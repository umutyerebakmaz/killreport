export interface RawKillmailItem {
  /** The row id; contents point at it through `parent_item_id`. */
  id?: bigint | number;
  /** The container (or hangar ship) this item sits in; null at the top level. */
  parent_item_id?: bigint | number | null;
  item_type_id: number;
  flag: number;
  quantity_dropped: number | null;
  quantity_destroyed: number | null;
  singleton: number;
}

export interface FittingModule {
  itemTypeId: number;
  flag: number;
  quantityDropped: number | null;
  quantityDestroyed: number | null;
  singleton: number;
  charge: FittingModule | null;
  /** A container's contents, a hangar ship's fit; empty for most items. */
  contents: FittingModule[];
}

export interface FittingSlot {
  slotIndex: number;
  module: FittingModule | null;
}

export interface Fitting {
  highSlots: FittingSlot[];
  midSlots: FittingSlot[];
  lowSlots: FittingSlot[];
  rigSlots: FittingSlot[];
  subsystemSlots: FittingSlot[];
  serviceSlots: FittingSlot[];
  implants: FittingModule[];
  cargo: FittingModule[];
  droneBay: FittingModule[];
  fleetHangar: FittingModule[];
  shipHangar: FittingModule[];
  fuelBay: FittingModule[];
  oreHold: FittingModule[];
  gasHold: FittingModule[];
  mineralHold: FittingModule[];
  salvageHold: FittingModule[];
  planetaryCommoditiesHold: FittingModule[];
  iceHold: FittingModule[];
  infrastructureHold: FittingModule[];
  infrastructureHangar: FittingModule[];
  fighterBay: FittingModule[];
  structureFuel: FittingModule[];
  coreRoom: FittingModule[];
}

/**
 * Slot count configuration for a ship
 */
export interface SlotCounts {
  hiSlots: number;
  medSlots: number;
  lowSlots: number;
  rigSlots: number;
  serviceSlots?: number;
}
