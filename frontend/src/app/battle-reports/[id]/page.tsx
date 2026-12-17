'use client';

import {
  PilotsTab,
  ShipsTab,
  TeamBalanceBar,
  TeamCard,
  TimelineTab,
} from '@/components/BattleReport';
import Loader from '@/components/Loader/Loader';
import SecurityStatus from '@/components/SecurityStatus/SecurityStatus';
import EveImage from '@/components/ui/EveImage';
import {
  useBattleReportQuery,
  useRecordBattleReportViewMutation,
  useUpdateBattleReportTeamsMutation,
  type BattleReportQuery,
} from '@/generated/graphql';
import {
  addTeam,
  byTeam,
  claimReportView,
  durationLabel,
  isoToDisplay,
  killTimeLabel,
  lossesByTeam,
  MAX_TEAMS,
  moveUnit,
  sameTeams,
  shipsByTeam,
  teamTotals,
  withoutEmptyTeams,
  type Teams,
} from '@/utils/battleReport';
import { formatISK } from '@/utils/formatISK';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';

type Report = NonNullable<BattleReportQuery['battleReport']>;
type TabId = 'pilots' | 'ships' | 'timeline';

/** Columns per team count; literal strings so Tailwind sees every class. */
const TEAM_GRID: Record<number, string> = {
  2: 'md:grid-cols-2',
  3: 'md:grid-cols-2 lg:grid-cols-3',
  4: 'md:grid-cols-2 lg:grid-cols-4',
};

const TABS: { id: TabId; label: string }[] = [
  { id: 'pilots', label: 'Pilots' },
  { id: 'ships', label: 'Ships' },
  { id: 'timeline', label: 'Timeline' },
];

function ReportView({ report }: { report: Report }) {
  // `saved` is what the server holds; `teams` is what this screen shows.
  // Only the creator can make one the other.
  const [saved, setSaved] = useState<Teams>(report.teams);
  const [teams, setTeams] = useState<Teams>(report.teams);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [updateTeams, { loading: saving }] =
    useUpdateBattleReportTeamsMutation();
  const changed = !sameTeams(teams, saved);
  const grid = TEAM_GRID[teams.length] ?? TEAM_GRID[2];

  const save = async () => {
    setSaveError(null);
    try {
      const result = await updateTeams({
        variables: { id: report.id, teams: withoutEmptyTeams(teams) },
      });
      const next = result.data?.updateBattleReportTeams.teams;
      if (next) {
        setSaved(next);
        setTeams(next);
      }
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : String(error));
    }
  };
  const [tab, setTab] = useState<TabId>('pilots');

  const totals = teamTotals(report.units, report.losses, teams);
  const units = byTeam(
    report.units.map((u) => ({ ...u, unitKey: u.key })),
    teams,
  );
  const pilots = byTeam(report.pilots, teams);
  const ships = shipsByTeam(report.ships, teams);
  const losses = lossesByTeam(report.losses, teams);
  const duration = durationLabel(
    report.summary.firstKillAt,
    report.summary.lastKillAt,
  );

  return (
    <div className="space-y-4">
      <header className="p-4 border border-white/10 bg-surface">
        <div className="flex items-start justify-between gap-4 mb-2">
          <h1 className="text-2xl font-semibold text-white">Battle report</h1>
          {report.creator && (
            <div className="flex items-center gap-3 text-right">
              <div className="text-sm">
                <div className="text-xs text-ink-muted">Prepared by</div>
                <div className="text-white">{report.creator.name}</div>
              </div>
              <EveImage
                kind="character"
                id={report.creator.characterId}
                name={report.creator.name}
                size={64}
              />
            </div>
          )}
        </div>
        <ul className="mb-3 space-y-1 text-sm">
          {report.ranges.map((range, i) => (
            <li key={i} className="flex flex-wrap items-center gap-2">
              <span className="text-white">{range.solarSystem.name}</span>
              <SecurityStatus
                securityStatus={range.solarSystem.securityStatus}
              />
              {range.solarSystem.constellation?.region && (
                <span className="text-ink-muted">
                  {range.solarSystem.constellation.region.name}
                </span>
              )}
              <span className="tabular-nums text-ink-muted">
                {isoToDisplay(range.start)} - {isoToDisplay(range.end)} UTC
              </span>
            </li>
          ))}
        </ul>
        <dl className="grid grid-cols-2 gap-2 text-sm md:grid-cols-4 tabular-nums">
          <div>
            <dt className="text-ink-muted">Duration</dt>
            <dd className="text-white">{duration ?? '-'}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">First kill (UTC)</dt>
            <dd className="text-white">
              {killTimeLabel(report.summary.firstKillAt) ?? '-'}
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted">Last kill (UTC)</dt>
            <dd className="text-white">
              {killTimeLabel(report.summary.lastKillAt) ?? '-'}
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted">Total ISK lost</dt>
            <dd className="text-white">{formatISK(report.summary.iskLost)}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Pilots</dt>
            <dd className="text-white">{report.summary.pilotCount}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Kills</dt>
            <dd className="text-white">{report.summary.killCount}</dd>
          </div>
        </dl>
      </header>

      <TeamBalanceBar totals={totals} />

      <div className="flex flex-wrap items-center gap-3 text-sm">
        {teams.length < MAX_TEAMS && (
          <button
            type="button"
            onClick={() => setTeams((current) => addTeam(current))}
            className="px-3 py-1 border border-white/10 text-ink-muted hover:bg-surface-inset hover:text-white"
          >
            Add team
          </button>
        )}
        {changed && report.canEdit && (
          <>
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="px-3 py-1 text-white bg-orange-600 hover:bg-orange-500 disabled:opacity-50"
            >
              Save teams
            </button>
            <button
              type="button"
              onClick={() => {
                setTeams(saved);
                setSaveError(null);
              }}
              className="px-3 py-1 border border-white/10 text-ink-muted hover:bg-surface-inset hover:text-white"
            >
              Undo
            </button>
          </>
        )}
        {changed && !report.canEdit && (
          <span className="text-ink-muted">
            Changes are not saved: only the report&apos;s creator can save
            teams.
          </span>
        )}
        {saveError && <span className="text-red-400">{saveError}</span>}
      </div>

      <div className={`grid gap-4 ${grid}`}>
        {teams.map((_, index) => (
          <TeamCard
            key={index}
            index={index}
            teamCount={teams.length}
            totals={totals[index]}
            units={units[index]}
            onMove={(key, target) =>
              setTeams((current) => moveUnit(current, key, target))
            }
          />
        ))}
      </div>

      <section className="border border-white/10 bg-surface">
        <div role="tablist" className="flex border-b border-white/10">
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`px-4 py-2 text-sm ${
                tab === id
                  ? 'bg-surface-inset text-orange-400'
                  : 'text-ink-muted hover:text-gray-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div role="tabpanel">
          {tab === 'pilots' && (
            <div className={`grid ${grid} md:divide-x md:divide-white/10`}>
              {pilots.map((rows, index) => (
                <PilotsTab key={index} pilots={rows} />
              ))}
            </div>
          )}
          {tab === 'ships' && (
            <div className={`grid ${grid} md:divide-x md:divide-white/10`}>
              {ships.map((rows, index) => (
                <ShipsTab key={index} ships={rows} />
              ))}
            </div>
          )}
          {tab === 'timeline' && <TimelineTab losses={losses} grid={grid} />}
        </div>
      </section>
    </div>
  );
}

export default function BattleReportPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useBattleReportQuery({
    variables: { id },
  });
  const [recordView] = useRecordBattleReportViewMutation();

  // One view per report and browser session: a reload, or React running
  // the effect twice in development, does not count again. A failed count
  // is not worth an error on the page.
  useEffect(() => {
    if (id && claimReportView(window.sessionStorage, id)) {
      recordView({ variables: { id } }).catch(() => undefined);
    }
  }, [id, recordView]);

  if (loading) return <Loader />;
  if (error) {
    return <p className="p-4 text-red-400">{error.message}</p>;
  }
  if (!data?.battleReport) {
    return (
      <div>
        <h1 className="mb-1 text-2xl font-semibold text-white">
          Battle report not found
        </h1>
        <p className="text-sm text-ink-muted">
          This report does not exist or has been removed.
        </p>
      </div>
    );
  }
  // key: a different report starts from its own saved split.
  return <ReportView key={data.battleReport.id} report={data.battleReport} />;
}
