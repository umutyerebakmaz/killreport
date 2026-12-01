import {
  FittingModuleResolvers,
  KillmailItemResolvers,
  KillmailResolvers,
  VictimResolvers,
} from '@generated-types';
import { DataLoaderContext } from '@app-types/context';
import { organizeFitting } from '@helpers/fitting-helper';
import { hasFittingSlots } from '@helpers/fitting-slots';
import type { FittingModule, FittingSlot } from '@helpers/type';
import { CELESTIAL_KIND } from '@resolvers/universe-map/queries';
import type { KillmailLocation } from '@services/killmail/killmail-location.service';
import {
  hullUnitPrice,
  itemUnitPrice,
  type PriceInfo,
} from '@utils/unit-price';

/** A type the kill-date lookup did not return is worth nothing. */
const NO_PRICE: PriceInfo = { price: 0, groupId: null, isBlueprint: false };

const killmailIdOf = (parent: any): number =>
  typeof parent.id === 'string' ? parseInt(parent.id, 10) : parent.id;

/** A type's price info on its killmail's kill day, via the killmailPrices loader. */
async function priceInfoOf(
  context: any,
  killmailId: number,
  typeId: number,
): Promise<PriceInfo> {
  const byType: Map<number, PriceInfo> =
    await context.loaders.killmailPrices.load(killmailId);
  return byType.get(typeId) ?? NO_PRICE;
}

/**
 * A killmail's values at kill-date prices, for one whose stored values are
 * missing. Same rules and rounding as helpers/calculate-killmail-values: the
 * hull is always destroyed and never drops.
 */
async function killmailValuesOf(
  killmailId: number,
  context: any,
): Promise<{
  totalValue: number;
  destroyedValue: number;
  droppedValue: number;
}> {
  const [victim, items, byType] = await Promise.all([
    context.loaders.victim.load(killmailId),
    context.loaders.items.load(killmailId),
    context.loaders.killmailPrices.load(killmailId) as Promise<
      Map<number, PriceInfo>
    >,
  ]);
  const info = (typeId: number) => byType.get(typeId) ?? NO_PRICE;

  const shipPrice = victim?.ship_type_id
    ? hullUnitPrice(info(victim.ship_type_id))
    : 0;
  let totalValue = shipPrice;
  let destroyedValue = shipPrice;
  let droppedValue = 0;
  for (const item of items) {
    const price = itemUnitPrice(
      info(item.item_type_id),
      item.singleton ?? null,
    );
    const quantityDestroyed = item.quantity_destroyed || 0;
    const quantityDropped = item.quantity_dropped || 0;
    destroyedValue += price * quantityDestroyed;
    droppedValue += price * quantityDropped;
    totalValue += price * (quantityDestroyed + quantityDropped);
  }

  const round = (value: number) => Math.round(value * 100) / 100;
  return {
    totalValue: round(totalValue),
    destroyedValue: round(destroyedValue),
    droppedValue: round(droppedValue),
  };
}

/**
 * The item types among `items` that are charges (category "Charge"), so that
 * organizeFitting can tell a loaded charge from the module it sits in. Each
 * level is loaded for every type at once, so the DataLoaders batch it.
 */
async function chargeTypeIdsOf(
  items: { item_type_id: number }[],
  context: DataLoaderContext,
): Promise<Set<number>> {
  const typeIds = [...new Set(items.map((item) => item.item_type_id))];
  const isCharge = await Promise.all(
    typeIds.map(async (typeId) => {
      const typeData = await context.loaders.type.load(typeId);
      if (!typeData?.group_id) return false;

      const groupData = await context.loaders.itemGroup.load(typeData.group_id);
      if (!groupData?.category_id) return false;

      const categoryData = await context.loaders.category.load(
        groupData.category_id,
      );
      return categoryData?.name === 'Charge';
    }),
  );
  return new Set(typeIds.filter((_, i) => isCharge[i]));
}

/**
 * Killmail Field Resolvers
 * Handles nested fields and computed properties for Killmail type
 * Uses DataLoaders to prevent N+1 queries
 */

export const killmailFields: KillmailResolvers = {
  solarSystem: async (parent: any, _, context) => {
    if (!parent.solarSystemId) return null;
    return context.loaders.solarSystem.load(parent.solarSystemId);
  },

  victim: async (parent: any, _, context) => {
    // Return raw Prisma data - victimFields will handle all field mappings
    const killmailId =
      typeof parent.id === 'string' ? parseInt(parent.id) : parent.id;
    const victim = await context.loaders.victim.load(killmailId);
    if (!victim) {
      console.error(
        `⚠️ victim not found for killmail ${killmailId} - data inconsistency!`,
      );
      return null;
    }
    return victim;
  },

  location: async (parent, _, context) => {
    const killmailId =
      typeof parent.id === 'string' ? parseInt(parent.id, 10) : parent.id;
    const location: KillmailLocation | null =
      await context.loaders.killmailLocation.load(killmailId);
    if (!location) return null;
    return { ...location, kind: CELESTIAL_KIND[location.kind] };
  },

  attackers: async (parent: any, _, context) => {
    const killmailId =
      typeof parent.id === 'string' ? parseInt(parent.id) : parent.id;
    // Return raw Prisma data - attackerFields will handle all field mappings
    return context.loaders.attackers.load(killmailId);
  },

  finalBlow: async (parent: any, _, context) => {
    const killmailId =
      typeof parent.id === 'string' ? parseInt(parent.id) : parent.id;
    // Return raw Prisma data - attackerFields will handle all field mappings
    return context.loaders.finalBlow.load(killmailId);
  },

  attackerCount: (parent: any) => {
    // Return cached attacker_count from database (set during killmail creation)
    // Check both camelCase (from query) and snake_case (from raw DB)
    return parent.attackerCount ?? parent.attacker_count ?? 0;
  },

  solo: (parent: any) => {
    // Use cached attacker_count from database
    // Check both camelCase (from query) and snake_case (from raw DB)
    const count = parent.attackerCount ?? parent.attacker_count ?? 0;
    return count === 1;
  },

  isWarRelated: (parent: any) => {
    // Set by worker-sovereignty-correlate. Accept camelCase (from query
    // resolvers) or snake_case (raw DB), default false when absent.
    return parent.isWarRelated ?? parent.is_war_related ?? false;
  },

  npc: async (parent: any, _, context) => {
    const killmailId =
      typeof parent.id === 'string' ? parseInt(parent.id) : parent.id;

    // Load all attackers for this killmail
    const attackers = await context.loaders.attackers.load(killmailId);

    // Check if all attackers are from NPC corporations
    // NPC corporations have IDs < 2,000,000 AND attackers typically don't have character_id
    if (attackers.length === 0) return false;

    const allNpc = attackers.every((attacker: any) => {
      const corpId = attacker.corporation_id;
      const hasCharacter =
        attacker.character_id !== null && attacker.character_id !== undefined;

      // NPC if: has corporation AND corporation_id < 2,000,000 AND no character
      return corpId && corpId < 2000000 && !hasCharacter;
    });

    return allNpc;
  },

  // The stored values are the norm; these fallbacks cover a killmail whose
  // values were never written, priced the same way the workers price them.
  totalValue: async (parent: any, _, context) => {
    if (parent.totalValue !== null && parent.totalValue !== undefined) {
      return parent.totalValue;
    }
    return (await killmailValuesOf(killmailIdOf(parent), context)).totalValue;
  },

  destroyedValue: async (parent: any, _, context) => {
    if (parent.destroyedValue !== null && parent.destroyedValue !== undefined) {
      return parent.destroyedValue;
    }
    return (await killmailValuesOf(killmailIdOf(parent), context))
      .destroyedValue;
  },

  droppedValue: async (parent: any, _, context) => {
    if (parent.droppedValue !== null && parent.droppedValue !== undefined) {
      return parent.droppedValue;
    }
    return (await killmailValuesOf(killmailIdOf(parent), context)).droppedValue;
  },

  items: async (parent: any, _, context) => {
    // Return raw Prisma data - killmailItemFields will handle all field mappings
    const killmailId =
      parent.killmail_id ||
      (typeof parent.id === 'string' ? parseInt(parent.id, 10) : parent.id);
    // Top-level rows only; a container's contents come through
    // KillmailItem.contents.
    const rows = await context.loaders.items.load(killmailId);
    return rows.filter((row: any) => row.parent_item_id == null);
  },

  fitting: async (parent: any, _, context) => {
    const killmailId =
      parent.killmail_id ||
      (typeof parent.id === 'string' ? parseInt(parent.id, 10) : parent.id);
    const rawItems = await context.loaders.items.load(killmailId);

    // Get ship type ID from victim to fetch slot counts
    const victim = await context.loaders.victim.load(killmailId);
    let slotCounts = undefined;
    let isCapsule = false;

    if (victim?.ship_type_id) {
      // Get ship type group ID to check if it should have fitting slots
      const shipType = await context.loaders.type.load(victim.ship_type_id);
      const groupId = shipType?.group_id;

      // Check if this is a Capsule (group_id = 29)
      isCapsule = groupId === 29;

      // Only ships and Upwell structures are fitted (helpers/fitting-slots).
      const group = groupId
        ? await context.loaders.itemGroup.load(groupId)
        : null;
      const category = group?.category_id
        ? await context.loaders.category.load(group.category_id)
        : null;
      const shouldHaveFitting = hasFittingSlots(category?.name, groupId);

      // If ship shouldn't have fitting (including Capsules), return empty fitting with 0 slots
      if (!shouldHaveFitting) {
        slotCounts = {
          hiSlots: 0,
          medSlots: 0,
          lowSlots: 0,
          rigSlots: 0,
          serviceSlots: 0,
        };
      } else {
        const dogmaAttributes = await context.loaders.typeDogmaAttributes.load(
          victim.ship_type_id,
        );

        if (dogmaAttributes && dogmaAttributes.length > 0) {
          // Extract slot counts from dogma attributes
          // Attribute IDs: hiSlots=14, medSlots=13, lowSlots=12, rigSlots=1137, serviceSlots=2056
          const hiSlotsAttr = dogmaAttributes.find(
            (attr: any) => attr.attribute_id === 14,
          );
          const medSlotsAttr = dogmaAttributes.find(
            (attr: any) => attr.attribute_id === 13,
          );
          const lowSlotsAttr = dogmaAttributes.find(
            (attr: any) => attr.attribute_id === 12,
          );
          const rigSlotsAttr = dogmaAttributes.find(
            (attr: any) => attr.attribute_id === 1137,
          );
          const serviceSlotsAttr = dogmaAttributes.find(
            (attr: any) => attr.attribute_id === 2056,
          );

          let hiSlots = hiSlotsAttr?.value ?? 0;
          let medSlots = medSlotsAttr?.value ?? 0;
          let lowSlots = lowSlotsAttr?.value ?? 0;
          const rigSlots = rigSlotsAttr?.value ?? 3;

          // FIX: Strategic Cruisers (T3) and some special ships have slot counts = 0
          // because they vary by subsystem/configuration.
          // For T3Cs, subsystems modify slot counts through dogma effects.
          // We need to calculate from subsystems' attribute modifiers.
          if (hiSlots === 0 || medSlots === 0 || lowSlots === 0) {
            // Get fitted subsystems
            const subsystemItems = rawItems.filter(
              (i: any) => i.flag >= 125 && i.flag <= 128,
            );

            if (subsystemItems.length > 0) {
              // Strategic Cruiser with subsystems - calculate from subsystem attributes
              let subsystemHiBonus = 0;
              let subsystemMedBonus = 0;
              let subsystemLowBonus = 0;

              for (const subsystem of subsystemItems) {
                const subsystemDogma =
                  await context.loaders.typeDogmaAttributes.load(
                    subsystem.item_type_id,
                  );

                if (subsystemDogma) {
                  // Subsystems use modifiers - attribute 14/13/12 with value indicating bonus
                  const hiBonus = subsystemDogma.find(
                    (attr: any) => attr.attribute_id === 14,
                  );
                  const medBonus = subsystemDogma.find(
                    (attr: any) => attr.attribute_id === 13,
                  );
                  const lowBonus = subsystemDogma.find(
                    (attr: any) => attr.attribute_id === 12,
                  );

                  if (hiBonus) subsystemHiBonus += hiBonus.value;
                  if (medBonus) subsystemMedBonus += medBonus.value;
                  if (lowBonus) subsystemLowBonus += lowBonus.value;
                }
              }

              // T3C base has some slots, subsystems add more
              if (hiSlots === 0) hiSlots = Math.round(subsystemHiBonus);
              if (medSlots === 0) medSlots = Math.round(subsystemMedBonus);
              if (lowSlots === 0) lowSlots = Math.round(subsystemLowBonus);
            }

            // Fallback: Calculate from fitted items if subsystem calculation didn't work
            if (hiSlots === 0 || medSlots === 0 || lowSlots === 0) {
              const highFlags = rawItems.filter(
                (i: any) => i.flag >= 27 && i.flag <= 34,
              );
              const midFlags = rawItems.filter(
                (i: any) => i.flag >= 19 && i.flag <= 26,
              );
              const lowFlags = rawItems.filter(
                (i: any) => i.flag >= 11 && i.flag <= 18,
              );

              if (hiSlots === 0 && highFlags.length > 0) {
                const maxFlag = Math.max(...highFlags.map((i: any) => i.flag));
                hiSlots = maxFlag - 27 + 1; // HiSlot0 = 27
              }
              if (medSlots === 0 && midFlags.length > 0) {
                const maxFlag = Math.max(...midFlags.map((i: any) => i.flag));
                medSlots = maxFlag - 19 + 1; // MedSlot0 = 19
              }
              if (lowSlots === 0 && lowFlags.length > 0) {
                const maxFlag = Math.max(...lowFlags.map((i: any) => i.flag));
                lowSlots = maxFlag - 11 + 1; // LoSlot0 = 11
              }

              // Final fallback to defaults if still 0
              hiSlots = hiSlots || 8;
              medSlots = medSlots || 8;
              lowSlots = lowSlots || 8;
            }
          }

          slotCounts = {
            hiSlots,
            medSlots,
            lowSlots,
            rigSlots,
            serviceSlots: serviceSlotsAttr?.value ?? undefined,
          };
        }
      }
    }

    // Organize items into fitting structure with actual slot counts
    const fitting = organizeFitting(
      rawItems,
      slotCounts,
      await chargeTypeIdsOf(rawItems, context),
    );

    // GraphQL shape. Every module and charge carries its killmail's id so
    // FittingModule.unitPrice can price it on the kill date. Only the
    // high, mid and low slots keep a module's charge.
    const toModule = (
      module: FittingModule | null,
      withCharge: boolean,
    ): any =>
      module
        ? {
            killmailId,
            itemTypeId: module.itemTypeId,
            flag: module.flag,
            quantityDropped: module.quantityDropped,
            quantityDestroyed: module.quantityDestroyed,
            singleton: module.singleton,
            charge:
              withCharge && module.charge
                ? toModule(module.charge, false)
                : null,
            contents: module.contents.map((content) =>
              toModule(content, false),
            ),
          }
        : null;
    const toSlots = (slots: FittingSlot[], withCharge: boolean) =>
      slots.map((slot) => ({
        slotIndex: slot.slotIndex,
        module: toModule(slot.module, withCharge),
      }));
    const toModules = (modules: FittingModule[]) =>
      modules.map((module) => toModule(module, false));

    return {
      highSlots: {
        totalSlots: slotCounts?.hiSlots ?? 8,
        slots: toSlots(fitting.highSlots, true),
      },
      midSlots: {
        totalSlots: slotCounts?.medSlots ?? 8,
        slots: toSlots(fitting.midSlots, true),
      },
      lowSlots: {
        totalSlots: slotCounts?.lowSlots ?? 8,
        slots: toSlots(fitting.lowSlots, true),
      },
      rigs: {
        totalSlots: slotCounts?.rigSlots ?? 3,
        slots: toSlots(fitting.rigSlots, false),
      },
      subsystems: {
        totalSlots: fitting.subsystemSlots.length,
        slots: toSlots(fitting.subsystemSlots, false),
      },
      serviceSlots: {
        totalSlots: fitting.serviceSlots.length,
        slots: toSlots(fitting.serviceSlots, false),
      },
      implants: isCapsule
        ? await (async () => {
            // For Capsules (Pods), create 10 implant slots like high/mid/low slots
            console.log('🔍 capsule detected! creating 10 implant slots...');
            console.log('total raw items:', rawItems.length);

            // Create 10 empty slots
            const implantSlots: any[] = Array.from({ length: 10 }, (_, i) => ({
              slotIndex: i,
              module: null,
            }));

            await Promise.all(
              rawItems.map(async (item: any) => {
                // Get dogma attributes for this item type
                const dogmaAttrs =
                  await context.loaders.typeDogmaAttributes.load(
                    item.item_type_id,
                  );

                // Find implantness attribute (ID: 331)
                const implantness = dogmaAttrs?.find(
                  (attr: any) => attr.attribute_id === 331,
                );

                if (implantness) {
                  const slotNumber = Math.round(implantness.value); // Slot number (1-10)
                  const slotIndex = slotNumber - 1; // Array index (0-9)

                  console.log(
                    `💎 found implant: type_id=${item.item_type_id}, implantness=${implantness.value}, slot=${slotNumber}, index=${slotIndex}`,
                  );

                  if (slotIndex >= 0 && slotIndex < 10) {
                    implantSlots[slotIndex].module = {
                      killmailId,
                      itemTypeId: item.item_type_id,
                      flag: item.flag,
                      quantityDropped: item.quantity_dropped,
                      quantityDestroyed: item.quantity_destroyed,
                      singleton: item.singleton,
                      charge: null,
                      contents: [],
                    };
                  }
                }
              }),
            );

            const filledCount = implantSlots.filter(
              (slot) => slot.module !== null,
            ).length;
            console.log(`✅ total implants found: ${filledCount} / 10`);
            console.log(
              '📊 implant slots:',
              implantSlots
                .map((s, i) =>
                  s.module ? `Slot ${i + 1}: filled` : `Slot ${i + 1}: empty`,
                )
                .join(', '),
            );

            return {
              totalSlots: 10,
              slots: implantSlots,
            };
          })()
        : {
            totalSlots: 0,
            slots: [],
          },
      cargo: toModules(fitting.cargo),
      droneBay: toModules(fitting.droneBay),
      fleetHangar: toModules(fitting.fleetHangar),
      shipHangar: toModules(fitting.shipHangar),
      infrastructureHangar: toModules(fitting.infrastructureHangar),
      fuelBay: toModules(fitting.fuelBay),
      oreHold: toModules(fitting.oreHold),
      gasHold: toModules(fitting.gasHold),
      mineralHold: toModules(fitting.mineralHold),
      salvageHold: toModules(fitting.salvageHold),
      planetaryCommoditiesHold: toModules(fitting.planetaryCommoditiesHold),
      iceHold: toModules(fitting.iceHold),
      infrastructureHold: toModules(fitting.infrastructureHold),
      fighterBay: toModules(fitting.fighterBay),
      structureFuel: toModules(fitting.structureFuel),
      coreRoom: toModules(fitting.coreRoom),
    } as any; // itemType will be resolved by FittingModule field resolver
  },
};

/**
 * Victim Field Resolvers
 * Handles nested fields for Victim type
 * Uses DataLoaders to prevent N+1 queries
 */
export const victimFields: VictimResolvers = {
  // Map snake_case database fields to camelCase GraphQL fields
  factionId: (parent: any) => parent.faction_id ?? null,
  damageTaken: (parent: any) => parent.damage_taken ?? 0,

  shipUnitPrice: async (parent: any, _, context) =>
    hullUnitPrice(
      await priceInfoOf(context, parent.killmail_id, parent.ship_type_id),
    ),

  position: (parent: any) => {
    if (!parent.position_x || !parent.position_y || !parent.position_z)
      return null;
    return {
      x: parent.position_x,
      y: parent.position_y,
      z: parent.position_z,
    };
  },

  // Nested entities - use DataLoaders
  character: async (parent: any, _, context) => {
    if (!parent.character_id) return null;
    return context.loaders.character.load(parent.character_id);
  },

  corporation: async (parent: any, _, context) => {
    if (!parent.corporation_id) return null;
    const corporation = await context.loaders.corporation.load(
      parent.corporation_id,
    );
    if (!corporation) return null;
    return {
      ...corporation,
      date_founded: corporation.date_founded?.toISOString() || null,
    } as any;
  },

  alliance: async (parent: any, _, context) => {
    if (!parent.alliance_id) return null;
    const alliance = await context.loaders.alliance.load(parent.alliance_id);
    if (!alliance) return null;
    return {
      ...alliance,
      date_founded: alliance.date_founded.toISOString(),
    } as any;
  },

  shipType: async (parent: any, _, context) => {
    if (!parent.ship_type_id) return null;
    const type = await context.loaders.type.load(parent.ship_type_id);
    if (!type) return null;
    return {
      ...type,
      created_at: type.created_at.toISOString(),
      updated_at: type.updated_at.toISOString(),
    } as any;
  },
};

/**
 * KillmailItem Field Resolvers
 * Handles nested fields for KillmailItem type
 * Uses DataLoaders to prevent N+1 queries
 */
export const killmailItemFields: KillmailItemResolvers = {
  // Map snake_case database fields to camelCase GraphQL fields (scalar fields directly from DB)
  flag: (parent: any) => parent.flag,
  singleton: (parent: any) => parent.singleton,
  quantityDropped: (parent: any) => parent.quantity_dropped ?? null,
  quantityDestroyed: (parent: any) => parent.quantity_destroyed ?? null,

  unitPrice: async (parent: any, _, context) =>
    itemUnitPrice(
      await priceInfoOf(context, parent.killmail_id, parent.item_type_id),
      parent.singleton ?? null,
    ),

  // Nested entities - use DataLoaders
  itemType: async (parent: any, _, context) => {
    if (!parent.item_type_id) return null;
    const type = await context.loaders.type.load(parent.item_type_id);
    if (!type) return null;
    return {
      ...type,
      created_at: type.created_at.toISOString(),
      updated_at: type.updated_at.toISOString(),
    } as any;
  },
  // The rows that sit in this one, from the killmail's batched items load.
  contents: async (parent: any, _, context) => {
    if (parent.id == null || parent.parent_item_id != null) return [];
    const rows = await context.loaders.items.load(parent.killmail_id);
    return rows.filter(
      (row: any) =>
        row.parent_item_id != null &&
        String(row.parent_item_id) === String(parent.id),
    );
  },
  charge: async (parent: any, _, context): Promise<any> => {
    // Get the parent item (raw Prisma data)
    const killmailId = parent.killmail_id;
    const flag = parent.flag;
    const itemTypeId = parent.item_type_id;

    if (!killmailId || flag === null || flag === undefined) {
      return null;
    }
    // A content has no charge, and a content is never a top-level module's
    // charge: a hangar ship's ammo carries the same slot flags.
    if (parent.parent_item_id != null) {
      return null;
    }

    // Fetch every top-level item with the same killmail_id and flag
    const allItemsInSlot = await context.loaders.items.load(killmailId);
    const itemsWithSameFlag = allItemsInSlot.filter(
      (item: any) => item.flag === flag && item.parent_item_id == null,
    );

    // A single item in this slot means there is no charge
    if (itemsWithSameFlag.length <= 1) {
      return null;
    }

    // Two items - use group_id to tell the module from the charge
    const { isCharge } = await import('../../utils/item-classifier.js');

    // First fetch the type info for every item
    const itemsWithTypes = await Promise.all(
      itemsWithSameFlag.map(async (item: any) => {
        const type = await context.loaders.type.load(item.item_type_id);
        return { ...item, type };
      }),
    );

    // Find the current item
    const currentItem = itemsWithTypes.find(
      (item: any) => item.item_type_id === itemTypeId,
    );

    if (!currentItem || !currentItem.type) {
      return null;
    }

    // If the current item is a charge it has no charge of its own
    if (isCharge(currentItem.type.group_id)) {
      return null;
    }

    // The current item is a module - look for a charge among the others
    const chargeItem = itemsWithTypes.find(
      (item: any) =>
        item.item_type_id !== itemTypeId &&
        item.type &&
        isCharge(item.type.group_id),
    );

    if (!chargeItem) {
      return null;
    }

    // Return raw Prisma data - killmailItemFields will handle mapping
    return chargeItem;
  },
};

/**
 * FittingModule Field Resolvers
 * Handles nested fields for FittingModule type (used in Fitting)
 * Note: Parent data comes from fitting-helper which already maps to camelCase
 */
export const fittingModuleFields: FittingModuleResolvers = {
  // Scalar fields - already in camelCase from fitting-helper
  flag: (parent: any) => parent.flag,
  singleton: (parent: any) => parent.singleton,
  quantityDropped: (parent: any) => parent.quantityDropped ?? null,
  quantityDestroyed: (parent: any) => parent.quantityDestroyed ?? null,

  // The fitting resolver puts killmailId on every module and charge.
  unitPrice: async (parent: any, _, context) =>
    itemUnitPrice(
      await priceInfoOf(context, parent.killmailId, parent.itemTypeId),
      parent.singleton ?? null,
    ),

  // Nested entities
  itemType: async (parent: any, _, context) => {
    if (!parent.itemTypeId) return null;
    const type = await context.loaders.type.load(parent.itemTypeId);
    if (!type) return null;
    return {
      ...type,
      created_at: type.created_at.toISOString(),
      updated_at: type.updated_at.toISOString(),
    } as any;
  },
  charge: async (parent: any) => {
    // Charge already resolved in fitting helper
    return parent.charge || null;
  },
};
