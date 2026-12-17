import type { ShareBattleReportQuery } from '@/generated/graphql';
import {
  byTeam,
  durationLabel,
  isoToDisplay,
  sortUnits,
  teamLetter,
  teamTotals,
  unitLabel,
} from '@/utils/battleReport';
import { eveImageUrl } from '@/utils/eveImageUrl';
import { formatISK } from '@/utils/formatISK';
import { formatSecurityStatus } from '@/utils/security';
import { securityHex } from './palette';

export type ShareBattleReport = NonNullable<
  ShareBattleReportQuery['battleReport']
>;

type Unit = ShareBattleReport['units'][number];

/** The shape `newReportId` produces on the backend; anything else is a 404. */
const REPORT_ID = /^[0-9A-Za-z]{10}$/;

export const isShareReportId = (id: string) => REPORT_ID.test(id);

/**
 * The report page's team colours (`components/BattleReport/teamColors.ts`)
 * as hex: sky-500, red-500, amber-400, emerald-500. Satori has no Tailwind.
 */
export const TEAM_HEX = ['#0ea5e9', '#ef4444', '#fbbf24', '#10b981'];

/** How many unit logos a team row shows before `+N`. */
const LOGOS = 4;

export interface BattleReportShareTeam {
  letter: string;
  color: string;
  /** The team's biggest unit by ISK lost, then pilots. */
  leadName: string;
  logos: string[];
  /** Units past the logos shown. */
  moreUnits: number;
  pilots: string;
  destroyed: string;
  efficiency: string;
  /** Share of all ISK destroyed, 0 to 1. */
  share: number;
}

export interface BattleReportShareCardProps {
  systemName: string;
  /** `+2 systems` when the report spans more than one. */
  moreSystems: string | null;
  secText: string;
  secColor: string;
  regionName: string;
  date: string;
  duration: string | null;
  kills: string;
  pilots: string;
  iskLost: string;
  teams: BattleReportShareTeam[];
}

const n = (value: number) => value.toLocaleString('en-US');

function unitLogo(unit: Unit): string {
  if (unit.alliance)
    return eveImageUrl({ kind: 'alliance', id: unit.alliance.id, size: 48 });
  if (unit.corporation)
    return eveImageUrl({
      kind: 'corporation',
      id: unit.corporation.id,
      size: 48,
    });
  const [kind, id] = unit.key.split(':');
  return eveImageUrl({
    kind:
      kind === 'alliance'
        ? 'alliance'
        : kind === 'corporation'
          ? 'corporation'
          : 'character',
    id: Number(id),
    size: 48,
  });
}

/** Systems in saved order, each once. */
function systems(r: ShareBattleReport) {
  const seen = new Map<number, ShareBattleReport['ranges'][number]>();
  for (const range of r.ranges)
    if (!seen.has(range.solarSystem.id)) seen.set(range.solarSystem.id, range);
  return [...seen.values()].map((range) => range.solarSystem);
}

/** Teams that have a unit, with their totals; an emptied team is left out. */
function shareTeams(r: ShareBattleReport): BattleReportShareTeam[] {
  const totals = teamTotals(r.units, r.losses, r.teams);
  const destroyed = totals.reduce((sum, t) => sum + t.iskDestroyed, 0);
  const units = byTeam(
    r.units.map((u) => ({ ...u, unitKey: u.key })),
    r.teams,
  );
  return totals.flatMap((team, index) => {
    const sorted = sortUnits(units[index]);
    if (sorted.length === 0) return [];
    return [
      {
        letter: teamLetter(index),
        color: TEAM_HEX[index] ?? TEAM_HEX[0],
        leadName: unitLabel(sorted[0]).name,
        logos: sorted.slice(0, LOGOS).map(unitLogo),
        moreUnits: Math.max(0, sorted.length - LOGOS),
        pilots: n(team.pilots),
        destroyed: formatISK(team.iskDestroyed),
        efficiency:
          team.efficiency === null
            ? '-'
            : `${Math.round(team.efficiency * 100)}%`,
        share: destroyed > 0 ? team.iskDestroyed / destroyed : 0,
      },
    ];
  });
}

export function battleReportShareProps(
  r: ShareBattleReport,
): BattleReportShareCardProps {
  const [first, ...rest] = systems(r);
  const start = r.summary.firstKillAt ?? r.ranges[0].start;
  return {
    systemName: first.name,
    moreSystems:
      rest.length === 0
        ? null
        : `+${rest.length} system${rest.length > 1 ? 's' : ''}`,
    secText: formatSecurityStatus(first.securityStatus),
    secColor: securityHex(first.securityStatus),
    regionName: first.constellation?.region?.name ?? '',
    date: `${isoToDisplay(start)} UTC`,
    duration: durationLabel(r.summary.firstKillAt, r.summary.lastKillAt),
    kills: n(r.summary.killCount),
    pilots: n(r.summary.pilotCount),
    iskLost: formatISK(r.summary.iskLost),
    teams: shareTeams(r),
  };
}

/** `og:title` and `og:description`, no dashes or middle dots. */
export function battleReportShareText(r: ShareBattleReport) {
  const p = battleReportShareProps(r);
  const names = systems(r).map((s) => s.name);
  const when = [p.date, p.duration].filter(Boolean).join(', ');
  const sides = p.teams
    .map((t) => `${t.leadName} (${t.destroyed} ISK destroyed)`)
    .join(' vs ');
  return {
    title: `Battle Report: ${names.join(', ')}`,
    description: `${when}. ${p.kills} kills, ${p.pilots} pilots, ${p.iskLost} ISK lost. ${sides}`,
  };
}
