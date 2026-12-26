/** Titan, Dreadnought, Carrier, Supercarrier, Capital Industrial Ship, Jump Freighter, Force Auxiliary, Lancer Dreadnought, Command Carrier. */
export const CAPITAL_GROUP_IDS = [
  30, 485, 547, 659, 883, 902, 1538, 4594, 5120,
];
/**
 * The capitals behind the CAPITAL pilot flag: CAPITAL_GROUP_IDS without
 * Titan and Supercarrier, which have flags of their own.
 */
export const CAPITAL_FLAG_GROUP_IDS = [485, 547, 883, 902, 1538, 4594, 5120];
export const SUPERCARRIER_GROUP_ID = 659;
export const TITAN_GROUP_ID = 30;
export const BLACK_OPS_GROUP_ID = 898;
/** Logistics (T2 cruisers), Logistics Frigate, Force Auxiliary. */
export const LOGISTICS_GROUP_IDS = [832, 1527, 1538];
/**
 * The T1 logistics hulls, which sit in the plain Frigate and Cruiser groups:
 * Bantam, Inquisitor, Navitas, Burst, Osprey, Augoror, Scythe, Exequror.
 */
export const LOGISTICS_TYPE_IDS = [582, 590, 592, 599, 620, 625, 631, 634];
/** Flag Cruiser (Monitor): flown only to command a fleet. */
export const FLAG_CRUISER_GROUP_ID = 1972;
/**
 * Command Ship and Command Destroyer: the fleet's links (command bursts).
 * Often an FC's ship, as often a links alt's, so they earn LINKS rather
 * than FC.
 */
export const COMMAND_GROUP_IDS = [540, 1534];
/** Cynosural Field Generator I, Covert Cynosural Field Generator I, Industrial Cynosural Field Generator. */
export const CYNO_TYPE_IDS = [21096, 28646, 52694];

/** CONCORD, an attacker on the losses it inflicts for a crime in highsec. */
export const CONCORD_CORPORATION_ID = 1000125;
/** Lower corporation IDs are NPC corporations. */
export const FIRST_PLAYER_CORPORATION_ID = 2_000_000;
/** Shown as 0.5 and up: highsec. */
export const HIGHSEC_MIN_SECURITY = 0.45;
/** Capsule, Shuttle and Corvette: killing a corpmate's says little. */
export const AWOX_IGNORED_GROUP_IDS = [29, 31, 237];

export const SHIP_CATEGORY_ID = 6;
/** Celestial and Station: counted nowhere, used only to find the system. */
export const CELESTIAL_CATEGORY_IDS = [2, 3];
/** Structure and Starbase. */
export const STRUCTURE_CATEGORY_IDS = [65, 23];

/** The pilot statistics window. */
export const INTEL_WINDOW_DAYS = 30;
/** The pilot flags look further back: a special ship is flown rarely. */
export const INTEL_FLAG_WINDOW_DAYS = 90;
