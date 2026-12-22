// Common types for KillmailsTable components
// Import generated types from GraphQL
import type {
  AllianceKillmailsQuery,
  CharacterKillmailsQuery,
  CorporationKillmailsQuery,
  KillmailsQuery,
  NewKillmailSubscription,
} from '@/generated/graphql';

import type { DayTotalsMap } from '@/utils/killmailDays';

// Extract the Killmail type from the GraphQL query result
export type Killmail =
  | NonNullable<KillmailsQuery['killmails']['items'][number]>
  | NonNullable<CharacterKillmailsQuery['killmails']['items'][number]>
  | NonNullable<CorporationKillmailsQuery['killmails']['items'][number]>
  | NonNullable<AllianceKillmailsQuery['killmails']['items'][number]>
  // The live feed deliberately does not select `attackers` - a fleet fight
  // carries hundreds of them and the only reader (getKillmailRowStyles entity
  // highlighting) is never active on the page the subscription runs on.
  | (NewKillmailSubscription['newKillmail'] & { attackers?: undefined });

export interface KillmailsTableProps {
  /** Killmails array - component will group by date automatically */
  killmails: Killmail[];
  /** Set of animating killmail IDs (for real-time updates) */
  animatingKillmails?: Set<string>;
  /** Loading state */
  loading?: boolean;
  /** Character ID for victim/attacker highlighting */
  characterId?: number;
  /** Corporation ID for victim/attacker highlighting */
  corporationId?: number;
  /** Alliance ID for victim/attacker highlighting */
  allianceId?: number;
  /** Each UTC day's kill count and ISK over every page, not just the rows here */
  dayTotals?: DayTotalsMap;
  /**
   * Shows the day's balance, ISK destroyed minus lost, on days with both. For a list about one
   * entity; a list about none has no side to be up or down.
   */
  showBalance?: boolean;
  /** Total across every page, shown right-aligned in the first date header */
  totalCount?: number;
}

export interface KillmailRowProps {
  /** Killmail data */
  killmail: Killmail;
  /** Whether the row should be animated */
  isAnimating?: boolean;
  /** Character ID for victim/attacker highlighting */
  characterId?: number;
  /** Corporation ID for victim/attacker highlighting */
  corporationId?: number;
  /** Alliance ID for victim/attacker highlighting */
  allianceId?: number;
}
