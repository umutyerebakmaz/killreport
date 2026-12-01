import { CAPSULE_GROUP_IDS } from '@config/ship-groups';

/**
 * A pod's flat price, as zKillboard and EVE-KILL value it: a pod has no
 * market price of its own, and what a pod kill is worth lives in its implants.
 */
export const CAPSULE_VALUE = 10000;
/** A blueprint copy's fixed price. */
export const BPC_VALUE = 0.01;

/** `killmail_items.singleton` of a blueprint copy. */
const SINGLETON_COPY = 2;

/** What the price rule needs to know about a type on the kill date. */
export type PriceInfo = {
  price: number;
  groupId: number | null;
  isBlueprint: boolean;
};

/** A hull's unit price. Group, not type 670, so the Genolution pod counts. */
export function hullUnitPrice(info: PriceInfo): number {
  return info.groupId !== null && CAPSULE_GROUP_IDS.includes(info.groupId)
    ? CAPSULE_VALUE
    : info.price;
}

/** An item's unit price: a blueprint copy is 0.01, anything else its price. */
export function itemUnitPrice(
  info: PriceInfo,
  singleton: number | null,
): number {
  return info.isBlueprint && singleton === SINGLETON_COPY
    ? BPC_VALUE
    : info.price;
}
