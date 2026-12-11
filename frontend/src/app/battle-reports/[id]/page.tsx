'use client';

import {
  PilotsTab,
  ShipsTab,
  TeamCard,
  TimelineTab,
} from '@/components/BattleReport';
import Loader from '@/components/Loader/Loader';
import SecurityStatus from '@/components/SecurityStatus/SecurityStatus';
import {
  useBattleReportQuery,
  useRecordBattleReportViewMutation,
  type BattleReportQuery,
} from '@/generated/graphql';
import {
  bySide,
  claimReportView,
  durationLabel,
  isoToDisplay,
  killTimeLabel,
  lossesByTeam,
  moveUnit,
  shipsByTeam,
  teamTotals,
  type Teams,
} from '@/utils/battleReport';
import { formatISK } from '@/utils/formatISK';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';

type Report = NonNullable<BattleReportQuery['battleReport']>;
type TabId = 'pilots' | 'ships' | 'timeline';

const TABS: { id: TabId; label: string }[] = [
  { id: 'pilots', label: 'Pilots' },
  { id: 'ships', label: 'Ships' },
  { id: 'timeline', label: 'Timeline' },
];

function ReportView({ report }: { report: Report }) {
  // The saved split is only the starting point; moves live on this screen.
  const [teams, setTeams] = useState<Teams>({
    a: report.teams.a,
    b: report.teams.b,
  });
  const [tab, setTab] = useState<TabId>('pilots');

  const totals = teamTotals(report.units, teams);
  const units = bySide(
    report.units.map((u) => ({ ...u, unitKey: u.key })),
    teams,
  );
  const pilots = bySide(report.pilots, teams);
  const ships = shipsByTeam(report.ships, teams);
  const losses = lossesByTeam(report.losses, teams);
  const duration = durationLabel(
    report.summary.firstKillAt,
    report.summary.lastKillAt,
  );

  return (
    <div className="space-y-4">
      <header className="p-4 border border-white/10 bg-surface">
        <h1 className="mb-2 text-2xl font-semibold text-white">
          Battle report
        </h1>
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

      <div className="grid gap-4 md:grid-cols-2">
        {(['a', 'b'] as const).map((side) => (
          <TeamCard
            key={side}
            side={side}
            totals={totals[side]}
            units={units[side]}
            onMove={(key) => setTeams((current) => moveUnit(current, key))}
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
            <div className="grid md:grid-cols-2 md:divide-x md:divide-white/10">
              <PilotsTab pilots={pilots.a} />
              <PilotsTab pilots={pilots.b} />
            </div>
          )}
          {tab === 'ships' && (
            <div className="grid md:grid-cols-2 md:divide-x md:divide-white/10">
              <ShipsTab ships={ships.a} />
              <ShipsTab ships={ships.b} />
            </div>
          )}
          {tab === 'timeline' && <TimelineTab losses={losses} />}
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
