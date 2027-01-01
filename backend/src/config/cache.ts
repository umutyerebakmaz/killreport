import { config } from '@config/config';

/**
 * Cache Configuration Constants
 */

/**
 * Cache TTL values in milliseconds
 */
export const CACHE_TTL = {
  /** Killmail page: the kill never changes, but its value settles days later
   *  and names arrive after it is saved. Same response-cache TTL as the list. */
  KILLMAIL_DETAIL: 300_000, // 5 minutes

  /** Static game data (types, categories, groups, dogma attributes) - never changes */
  STATIC_GAME_DATA: 31536000_000, // 365 days (1 year)

  /** Character/Corporation/Alliance info: corporation, alliance, title,
   *  member counts and sovereignty all move, so a refresh by the info
   *  workers shows up within two hours. */
  ENTITY_INFO: 7_200_000, // 2 hours

  /** Sovereignty holders: worker-sov-map refreshes every 30 minutes */
  SOVEREIGNTY: 1_800_000, // 30 minutes

  /** Jita prices: queue-prices refreshes them once a day */
  MARKET_PRICE: 3_600_000, // 1 hour

  /** Killmails list - first pages (new killmails arrive frequently) */
  KILLMAIL_LIST_FIRST_PAGES: 60_000, // 1 minute

  /** Killmails list - later pages (less frequently accessed) */
  KILLMAIL_LIST: 300_000, // 5 minutes

  /** Hourly ESI snapshots - the map popup's activity numbers */
  LIVE_SYSTEM_DATA: 300_000, // 5 minutes
  /**
   * Active sovereignty campaigns: the worker writes them every minute and the
   * map shows their scores live, so the response cache may not hold them for
   * the 2 minutes DEFAULT_PUBLIC would.
   */
  LIVE_CAMPAIGNS: 60_000, // 1 minute

  /** Default for other public queries */
  DEFAULT_PUBLIC: 120_000, // 2 minutes

  /** Redis default when no specific TTL */
  REDIS_DEFAULT: 60_000, // 1 minute
} as const;

/**
 * Public queries that can be cached for all users
 * Private queries (user-specific) will use per-user cache
 */
export const PUBLIC_CACHE_QUERIES = [
  // List queries
  'Alliances',
  'Corporations',
  'Characters',
  'Killmails',
  'MostValuableKillmails',
  'KillmailsDateCounts',
  'Types',
  'Categories',
  'ItemGroups',
  'Regions',
  'Constellations',
  'SolarSystems',

  // Detail page queries (single entity)
  'Killmail',
  'KillmailDetail',
  'Alliance',
  'AllianceDetail',
  'Corporation',
  'CorporationDetail',
  'Character',
  'CharacterDetail',
  'Type',
  'TypeDetail',
  'Category',
  'CategoryDetail',
  'ItemGroup',
  'ItemGroupDetail',
  'Region',
  'RegionDetail',
  'Constellation',
  'ConstellationDetail',
  'SolarSystem',
  'SolarSystemDetail',

  // Universe map — static geometry, same body for every visitor
  'MapGeometry',
  'MapCelestials',
  'MapLabels',
  'MapSystemDetails',
  // The sovereignty layer's timers and recent changes: the same body for every
  // visitor, so one shared entry rather than one per token.
  'MapSovCampaigns',
  'MapSovChanges',
] as const;

/**
 * TTL per GraphQL schema coordinate (Query field)
 * More specific than operation-based TTL
 */
export const TTL_PER_SCHEMA_COORDINATE: Record<string, number> = {
  // Killmail queries
  'Query.killmail': CACHE_TTL.KILLMAIL_DETAIL,
  'Query.killmailDetail': CACHE_TTL.KILLMAIL_DETAIL,
  'Query.killmails': CACHE_TTL.KILLMAIL_LIST,
  'Query.killmailsDateCounts': CACHE_TTL.KILLMAIL_LIST, // Same as killmails list
  'Query.mostValuableKillmails': CACHE_TTL.KILLMAIL_LIST,

  // Static game data queries
  'Query.type': CACHE_TTL.STATIC_GAME_DATA,
  'Query.typeDetail': CACHE_TTL.STATIC_GAME_DATA,
  'Query.category': CACHE_TTL.STATIC_GAME_DATA,
  'Query.categoryDetail': CACHE_TTL.STATIC_GAME_DATA,
  'Query.itemGroup': CACHE_TTL.STATIC_GAME_DATA,
  'Query.itemGroupDetail': CACHE_TTL.STATIC_GAME_DATA,
  'Query.types': CACHE_TTL.STATIC_GAME_DATA,
  'Query.categories': CACHE_TTL.STATIC_GAME_DATA,
  'Query.itemGroups': CACHE_TTL.STATIC_GAME_DATA,

  // Dogma static data queries (never change)
  'Query.dogmaAttribute': CACHE_TTL.STATIC_GAME_DATA,
  'Query.dogmaAttributes': CACHE_TTL.STATIC_GAME_DATA,
  'Query.dogmaEffect': CACHE_TTL.STATIC_GAME_DATA,
  'Query.dogmaEffects': CACHE_TTL.STATIC_GAME_DATA,

  // Entity info queries
  'Query.character': CACHE_TTL.ENTITY_INFO,
  'Query.characterDetail': CACHE_TTL.ENTITY_INFO,
  'Query.corporation': CACHE_TTL.ENTITY_INFO,
  'Query.corporationDetail': CACHE_TTL.ENTITY_INFO,
  'Query.alliance': CACHE_TTL.ENTITY_INFO,
  'Query.allianceDetail': CACHE_TTL.ENTITY_INFO,

  // Geo queries
  'Query.region': CACHE_TTL.STATIC_GAME_DATA,
  'Query.regions': CACHE_TTL.STATIC_GAME_DATA,
  'Query.constellation': CACHE_TTL.STATIC_GAME_DATA,
  'Query.constellations': CACHE_TTL.STATIC_GAME_DATA,
  'Query.solarSystem': CACHE_TTL.STATIC_GAME_DATA,
  'Query.solarSystems': CACHE_TTL.STATIC_GAME_DATA,
  'Query.mapGeometry': CACHE_TTL.STATIC_GAME_DATA,
  'Query.mapCelestials': CACHE_TTL.STATIC_GAME_DATA,
  'Query.mapLabels': CACHE_TTL.STATIC_GAME_DATA,
  // Not STATIC_GAME_DATA like the three above: this coordinate carries the
  // hourly activity snapshot. Query.solarSystem's 365 days over the same
  // numbers is exactly the bug this query exists to avoid.
  'Query.mapSystemDetails': CACHE_TTL.LIVE_SYSTEM_DATA,
  'Query.sovereigntyActiveCampaigns': CACHE_TTL.LIVE_CAMPAIGNS,
  // Territory changes are detected by worker-sov-map, every 30 minutes.
  'Query.recentTerritoryChanges': CACHE_TTL.SOVEREIGNTY,

  // Live fields reachable from the long-lived queries above. useResponseCache
  // takes the shortest TTL of every coordinate a query selects, so without
  // these a region page would hold its sovereignty holder, a system page its
  // hourly activity and a type page its Jita price for a year.
  'SolarSystem.latestActivity': CACHE_TTL.LIVE_SYSTEM_DATA,
  'Region.sovereignty': CACHE_TTL.SOVEREIGNTY,
  'Constellation.sovereignty': CACHE_TTL.SOVEREIGNTY,
  'Type.jitaPrice': CACHE_TTL.MARKET_PRICE,

  // Per-user, never cached: a shared bucket would serve one user's data to another.
  'Query.me': 0,
  'Query.myTracker': 0,
  'Query.mySessions': 0,

  // Never cached: an analysis must use today's data, and a shared report must
  // vanish the moment its Redis record expires, not two minutes later.
  'Query.intelAnalysis': 0,
  'Query.intelReport': 0,
  'Query.characterFlags': 0,

  // The response cache stays off while the feature is in development. The raw
  // battle data has its own Redis cache in the data service
  // (`battle-report:raw:{rangesHash}`, 300 s / 3600 s).
  'Query.battleReport': 0,
  // Login required, and the raw cache above already holds what it reads.
  'Query.battleReportPreview': 0,
  // The list page caches itself in the list service
  // (`battle-report:list:{page}`, 60 s).
  'Query.battleReports': 0,

  // Live: the worker status service shares one result for five seconds.
  'Query.workerStatus': 0,
};

/**
 * Maximum TTL for sanity check (1 year for static data)
 */
export const MAX_CACHE_TTL_SECONDS = 31536000; // 365 days

/**
 * Redis connection configuration.
 *
 * The URL comes from config, not from process.env directly: this module runs
 * when it is first imported, and server.ts imports it before the module that
 * loads .env. Read here, REDIS_URL was still empty and the client silently
 * fell back to database 0.
 */
export const REDIS_CONFIG = {
  url: config.redis.url,
  maxRetriesPerRequest: 3,
  lazyConnect: true,
  enableReadyCheck: true,
  connectTimeout: 10000, // 10 seconds
  retryStrategy: (times: number) => {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
} as const;
