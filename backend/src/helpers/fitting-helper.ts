import { InventoryFlag } from '../constants/inventory-flags';
import {
  Fitting,
  FittingModule,
  FittingSlot,
  RawKillmailItem,
  SlotCounts,
} from './type';

/**
 * Fitting Helper Service
 * Organizes killmail items into a structured fitting format
 * Groups modules by slot types (high/mid/low/rigs/subsystems)
 */

/**
 * Groups items by their flag number
 * Used to detect modules and their charges (same flag = module + charge)
 */
function groupItemsByFlag(
  items: RawKillmailItem[],
): Map<number, RawKillmailItem[]> {
  const flagGroups = new Map<number, RawKillmailItem[]>();

  for (const item of items) {
    if (!flagGroups.has(item.flag)) {
      flagGroups.set(item.flag, []);
    }
    flagGroups.get(item.flag)!.push(item);
  }

  return flagGroups;
}

/**
 * Determines which item is the module and which is the charge
 * Logic:
 * 1. When the caller knows which types are charges (category Charge), one
 *    charge and one non-charge on a flag settle it. This is the case that
 *    matters: ESI sends a fitted weapon and its ammo both with singleton 0,
 *    and ammo usually has the higher type id, so rules 2-4 alone paired 82%
 *    of high slot weapons the wrong way round (measured 2026-10-02).
 * 2. singleton=1 (fitted item) is the module
 * 3. singleton=0 (stacked/charged item) is the charge
 * 4. If multiple singleton=1 items, higher item_type_id is likely the module (weapon vs ammo)
 */
function separateModuleAndCharge(
  items: RawKillmailItem[],
  chargeTypeIds?: ReadonlySet<number>,
): {
  module: RawKillmailItem;
  charge: RawKillmailItem | null;
} {
  if (items.length === 1) {
    return { module: items[0], charge: null };
  }

  if (chargeTypeIds) {
    const charges = items.filter((i) => chargeTypeIds.has(i.item_type_id));
    const modules = items.filter((i) => !chargeTypeIds.has(i.item_type_id));
    if (charges.length === 1 && modules.length === 1) {
      return { module: modules[0], charge: charges[0] };
    }
  }

  // Separate by singleton value first
  const singletonOnes = items.filter((i) => i.singleton === 1);
  const singletonZeros = items.filter((i) => i.singleton === 0);

  let module: RawKillmailItem;
  let charge: RawKillmailItem | null = null;

  if (singletonOnes.length === 1 && singletonZeros.length === 1) {
    // Clear case: singleton=1 is module, singleton=0 is charge
    module = singletonOnes[0];
    charge = singletonZeros[0];
  } else if (singletonOnes.length === 2) {
    // Both singleton=1: higher type_id is the module (weapon/launcher)
    // lower type_id is the charge (ammo/missile)
    const sorted = [...singletonOnes].sort(
      (a, b) => b.item_type_id - a.item_type_id,
    );
    module = sorted[0];
    charge = sorted[1];
  } else {
    // Fallback: sort by singleton desc, then type_id desc
    const sorted = [...items].sort((a, b) => {
      if (a.singleton !== b.singleton) {
        return b.singleton - a.singleton;
      }
      return b.item_type_id - a.item_type_id;
    });
    module = sorted[0];
    charge = sorted[1] || null;
  }

  return { module, charge };
}

/**
 * Converts raw item to FittingModule with charge detection
 */
function convertToFittingModule(
  items: RawKillmailItem[],
  chargeTypeIds?: ReadonlySet<number>,
  contents: FittingModule[] = [],
): FittingModule {
  const { module, charge } = separateModuleAndCharge(items, chargeTypeIds);

  return {
    itemTypeId: module.item_type_id,
    flag: module.flag,
    quantityDropped: module.quantity_dropped,
    quantityDestroyed: module.quantity_destroyed,
    singleton: module.singleton,
    charge: charge
      ? {
          itemTypeId: charge.item_type_id,
          flag: charge.flag,
          quantityDropped: charge.quantity_dropped,
          quantityDestroyed: charge.quantity_destroyed,
          singleton: charge.singleton,
          charge: null, // Charges don't have nested charges
          contents: [],
        }
      : null,
    contents,
  };
}

/**
 * Creates empty slots for a slot range
 * e.g., for high slots (flags 27-34), creates 8 slots
 */
function createSlotArray(minFlag: number, maxFlag: number): FittingSlot[] {
  const slots: FittingSlot[] = [];
  for (let flag = minFlag; flag <= maxFlag; flag++) {
    slots.push({
      slotIndex: flag - minFlag,
      module: null,
    });
  }
  return slots;
}

/**
 * Fills slot array with modules from flagGroups
 */
function fillSlots(
  slots: FittingSlot[],
  minFlag: number,
  maxFlag: number,
  flagGroups: Map<number, RawKillmailItem[]>,
  chargeTypeIds?: ReadonlySet<number>,
): void {
  for (let flag = minFlag; flag <= maxFlag; flag++) {
    const items = flagGroups.get(flag);
    if (items && items.length > 0) {
      const slotIndex = flag - minFlag;
      slots[slotIndex].module = convertToFittingModule(items, chargeTypeIds);
    }
  }
}

/**
 * Main function: Organizes killmail items into fitting structure
 * @param items - Raw killmail items
 * @param slotCounts - Optional slot counts from dogma attributes. If not provided, uses max (8 for modules, 3 for rigs)
 * @param chargeTypeIds - Optional: the item types in category Charge, used to tell a loaded charge from its module
 */
export function organizeFitting(
  items: RawKillmailItem[],
  slotCounts?: SlotCounts,
  chargeTypeIds?: ReadonlySet<number>,
): Fitting {
  // Contents (rows with a parent) hang under their container or hangar ship
  // and never take part in the victim's own fit: a hangar ship's modules
  // carry real slot flags.
  const topLevel = items.filter((item) => item.parent_item_id == null);
  const contentsByParent = new Map<string, RawKillmailItem[]>();
  for (const item of items) {
    if (item.parent_item_id == null) continue;
    const key = String(item.parent_item_id);
    contentsByParent.set(key, [...(contentsByParent.get(key) ?? []), item]);
  }
  const withContents = (item: RawKillmailItem): FittingModule =>
    convertToFittingModule(
      [item],
      undefined,
      (item.id == null
        ? []
        : (contentsByParent.get(String(item.id)) ?? [])
      ).map((content) => convertToFittingModule([content])),
    );

  const flagGroups = groupItemsByFlag(topLevel);

  // Use provided slot counts or default to maximum
  const hiSlotCount = slotCounts?.hiSlots ?? 8;
  const medSlotCount = slotCounts?.medSlots ?? 8;
  const lowSlotCount = slotCounts?.lowSlots ?? 8;
  const rigSlotCount = slotCounts?.rigSlots ?? 3;

  // Create slot arrays with actual ship slot counts
  const highSlots = createSlotArray(
    InventoryFlag.HiSlot0,
    InventoryFlag.HiSlot0 + hiSlotCount - 1,
  );
  const midSlots = createSlotArray(
    InventoryFlag.MedSlot0,
    InventoryFlag.MedSlot0 + medSlotCount - 1,
  );
  const lowSlots = createSlotArray(
    InventoryFlag.LoSlot0,
    InventoryFlag.LoSlot0 + lowSlotCount - 1,
  );

  // Fill slots with modules
  fillSlots(
    highSlots,
    InventoryFlag.HiSlot0,
    InventoryFlag.HiSlot0 + hiSlotCount - 1,
    flagGroups,
    chargeTypeIds,
  );
  fillSlots(
    midSlots,
    InventoryFlag.MedSlot0,
    InventoryFlag.MedSlot0 + medSlotCount - 1,
    flagGroups,
    chargeTypeIds,
  );
  fillSlots(
    lowSlots,
    InventoryFlag.LoSlot0,
    InventoryFlag.LoSlot0 + lowSlotCount - 1,
    flagGroups,
    chargeTypeIds,
  );

  // Extract rigs as slots (like high/mid/low)
  const rigSlots: FittingSlot[] = [];
  for (let i = 0; i < rigSlotCount; i++) {
    rigSlots.push({
      slotIndex: i,
      module: null,
    });
  }
  fillSlots(
    rigSlots,
    InventoryFlag.RigSlot0,
    InventoryFlag.RigSlot0 + rigSlotCount - 1,
    flagGroups,
    chargeTypeIds,
  );

  // Subsystems - only for T3 Cruisers/Destroyers (check if any subsystem flags exist)
  const subsystemSlots: FittingSlot[] = [];
  let hasSubsystems = false;
  for (
    let flag = InventoryFlag.SubSystem0;
    flag <= InventoryFlag.SubSystem7;
    flag++
  ) {
    if (flagGroups.has(flag)) {
      hasSubsystems = true;
      break;
    }
  }

  if (hasSubsystems) {
    // Determine actual subsystem count from items (max 4 for T3 Cruisers, 8 for potential future ships)
    let maxSubsystemFlag = InventoryFlag.SubSystem3;
    for (
      let flag = InventoryFlag.SubSystem4;
      flag <= InventoryFlag.SubSystem7;
      flag++
    ) {
      if (flagGroups.has(flag)) {
        maxSubsystemFlag = flag;
      }
    }
    const subsystemCount = maxSubsystemFlag - InventoryFlag.SubSystem0 + 1;

    for (let i = 0; i < subsystemCount; i++) {
      subsystemSlots.push({
        slotIndex: i,
        module: null,
      });
    }
    fillSlots(
      subsystemSlots,
      InventoryFlag.SubSystem0,
      maxSubsystemFlag,
      flagGroups,
      chargeTypeIds,
    );
  }

  // Implants (Pod/Capsule) - EVE SDE only has flag 89 for all implants
  // In killmails, implants appear with flag 89 and are differentiated by slot attribute
  const implants: FittingModule[] = [];
  const implantItems = flagGroups.get(InventoryFlag.Implant0) || [];
  implantItems.forEach((item) => {
    implants.push(withContents(item));
  });

  // Cargo
  const cargoItems = flagGroups.get(InventoryFlag.Cargo) || [];
  const cargo = cargoItems.map((item) => withContents(item));

  // Drone Bay
  const droneBayItems = flagGroups.get(InventoryFlag.DroneBay) || [];
  const droneBay = droneBayItems.map((item) => withContents(item));

  // Fleet Hangar
  const fleetHangarItems = flagGroups.get(InventoryFlag.FleetHangar) || [];
  const fleetHangar = fleetHangarItems.map((item) => withContents(item));

  // Ship Hangar: assembled ships, each with its fit as contents
  const shipHangar = (flagGroups.get(InventoryFlag.ShipHangar) || []).map(
    withContents,
  );

  // Specialized Cargo Holds (extracted separately for UI)
  const fuelBayItems = flagGroups.get(InventoryFlag.SpecializedFuelBay) || [];
  const fuelBay = fuelBayItems.map((item) => withContents(item));

  const oreHoldItems = [
    ...(flagGroups.get(InventoryFlag.SpecializedOreHold) || []),
    ...(flagGroups.get(InventoryFlag.SpecializedAsteroidHold) || []),
  ];
  const oreHold = oreHoldItems.map((item) => withContents(item));

  const gasHoldItems = flagGroups.get(InventoryFlag.SpecializedGasHold) || [];
  const gasHold = gasHoldItems.map((item) => withContents(item));

  const mineralHoldItems =
    flagGroups.get(InventoryFlag.SpecializedMineralHold) || [];
  const mineralHold = mineralHoldItems.map((item) => withContents(item));

  const salvageHoldItems =
    flagGroups.get(InventoryFlag.SpecializedSalvageHold) || [];
  const salvageHold = salvageHoldItems.map((item) => withContents(item));

  const planetaryCommoditiesHoldItems =
    flagGroups.get(InventoryFlag.SpecializedPlanetaryCommoditiesHold) || [];
  const planetaryCommoditiesHold = planetaryCommoditiesHoldItems.map((item) =>
    withContents(item),
  );

  const iceHoldItems = flagGroups.get(InventoryFlag.SpecializedIceHold) || [];
  const iceHold = iceHoldItems.map((item) => withContents(item));

  const infrastructureHoldItems =
    flagGroups.get(InventoryFlag.InfrastructureHold) || [];
  const infrastructureHold = infrastructureHoldItems.map((item) =>
    withContents(item),
  );

  // Other Special Holds (Combined into infrastructureHangar for backward compatibility)
  const otherSpecialHoldItems: RawKillmailItem[] = [];
  const otherSpecialHoldFlags = [
    InventoryFlag.RafflesHangar,
    InventoryFlag.SpecializedShipHold,
    InventoryFlag.SpecializedSmallShipHold,
    InventoryFlag.SpecializedMediumShipHold,
    InventoryFlag.SpecializedLargeShipHold,
    InventoryFlag.SpecializedIndustrialShipHold,
    InventoryFlag.SpecializedAmmoHold,
    InventoryFlag.SpecializedCommandCenterHold,
    InventoryFlag.SpecializedMaterialBay,
    InventoryFlag.QuafeBay,
    InventoryFlag.BoosterBay,
    InventoryFlag.SubsystemBay,
    InventoryFlag.FrigateEscapeBay,
    InventoryFlag.StructureDeedBay,
    InventoryFlag.CorpProjectsHangar,
    InventoryFlag.MoonMaterialBay,
  ];

  otherSpecialHoldFlags.forEach((flag) => {
    const items = flagGroups.get(flag);
    if (items) {
      otherSpecialHoldItems.push(...items);
    }
  });

  const infrastructureHangar = otherSpecialHoldItems.map((item) =>
    withContents(item),
  );

  // Fighter Bay (includes all fighter tube flags)
  const fighterBayItems: RawKillmailItem[] = [];
  for (
    let flag = InventoryFlag.FighterBay;
    flag <= InventoryFlag.FighterTube4;
    flag++
  ) {
    const items = flagGroups.get(flag);
    if (items) {
      fighterBayItems.push(...items);
    }
  }
  const fighterBay = fighterBayItems.map((item) => withContents(item));

  // Service Slots (Upwell Structures) - only for structures (check if any service slot flags exist)
  const serviceSlots: FittingSlot[] = [];
  let hasServiceSlots = false;
  for (
    let flag = InventoryFlag.ServiceSlot0;
    flag <= InventoryFlag.ServiceSlot7;
    flag++
  ) {
    if (flagGroups.has(flag)) {
      hasServiceSlots = true;
      break;
    }
  }

  if (hasServiceSlots) {
    // Use actual service slot count from dogma or max from fitted items
    const serviceSlotCount = slotCounts?.serviceSlots ?? 8;
    for (let i = 0; i < serviceSlotCount; i++) {
      serviceSlots.push({
        slotIndex: i,
        module: null,
      });
    }
    fillSlots(
      serviceSlots,
      InventoryFlag.ServiceSlot0,
      InventoryFlag.ServiceSlot0 + serviceSlotCount - 1,
      flagGroups,
      chargeTypeIds,
    );
  }

  // Structure Fuel Bay (Upwell Structures)
  const structureFuelItems = flagGroups.get(InventoryFlag.StructureFuel) || [];
  const structureFuel = structureFuelItems.map((item) => withContents(item));

  // Structure Deed Bay (Upwell Structures - used as core room equivalent)
  const coreRoomItems = flagGroups.get(InventoryFlag.StructureDeedBay) || [];
  const coreRoom = coreRoomItems.map((item) => withContents(item));

  return {
    highSlots,
    midSlots,
    lowSlots,
    rigSlots,
    subsystemSlots,
    serviceSlots,
    implants,
    cargo,
    droneBay,
    fleetHangar,
    shipHangar,
    fuelBay,
    oreHold,
    gasHold,
    mineralHold,
    salvageHold,
    planetaryCommoditiesHold,
    iceHold,
    infrastructureHold,
    infrastructureHangar,
    fighterBay,
    structureFuel,
    coreRoom,
  };
}
