'use client';

import AuthButton from '@/components/AuthButton/AuthButton';
import {
  PilotsTab,
  ReportHeader,
  ShipsTab,
  TeamCard,
  TimelineTab,
} from '@/components/BattleReport';
import RangeRowsForm, {
  type RangeRowValue,
} from '@/components/BattleReport/RangeRowsForm';
import Loader from '@/components/Loader/Loader';
import { useAuth } from '@/hooks/useAuth';
import { useTabList } from '@/hooks/useTabList';
import {
  useBattleReportPreviewLazyQuery,
  useDeleteBattleReportMutation,
  useBattleReportQuery,
  useCreateBattleReportMutation,
  useRecordBattleReportViewMutation,
  useUpdateBattleReportMutation,
  type BattleReportQuery,
} from '@/generated/graphql';
import {
  addTeam,
  byTeam,
  claimReportView,
  groupShipRows,
  MAX_TEAMS,
  moveUnit,
  sameTeams,
  shipsByTeam,
  sortShipRows,
  teamTotals,
  withoutEmptyTeams,
  type PilotSort,
  type ShipFigures,
  type ShipGrouping,
  type Teams,
} from '@/utils/battleReport';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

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
const TAB_IDS = TABS.map((t) => t.id);

const PILOT_SORTS: { id: PilotSort; label: string }[] = [
  { id: 'losses', label: 'Losses' },
  { id: 'damage', label: 'Damage' },
];

const SHIP_GROUPINGS: { id: ShipGrouping; label: string }[] = [
  { id: 'types', label: 'Types' },
  { id: 'groups', label: 'Groups' },
];

const SHIP_FIGURES: { id: ShipFigures; label: string }[] = [
  { id: 'lost', label: 'Lost' },
  { id: 'damage', label: 'Dmg' },
];

/** A pair of pressed-or-not buttons choosing one of a few views. */
function Toggle<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1">
      {options.map(({ id, label: text }) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className="button button-secondary button-sm"
        >
          {text}
        </button>
      ))}
    </div>
  );
}

const toRangeInput = (r: RangeRowValue) => ({
  solarSystemId: r.systemId,
  start: r.start,
  end: r.end,
});

/**
 * The report's ranges as an editable form, br.evetools style. The creator
 * saves ranges and teams with one Update; any logged-in pilot can save the
 * rows as a report of their own with Create new BR, whose teams are split
 * anew. Analyze previews each row before either.
 */
function RangesEditor({
  report,
  teams,
  teamsChanged,
  onSaved,
  extraActions,
}: {
  report: Report;
  teams: Teams;
  teamsChanged: boolean;
  onSaved: (teams: Teams) => void;
  /** Beside the form's buttons, or beside Log in: Add team, Undo and its note. */
  extraActions?: ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [update, { loading: updating }] = useUpdateBattleReportMutation({
    refetchQueries: ['BattleReport'],
    awaitRefetchQueries: true,
  });
  const [create, { loading: creating }] = useCreateBattleReportMutation();
  const [remove, { loading: deleting }] = useDeleteBattleReportMutation({
    // The list the page goes back to must not show the report from cache.
    update: (cache) => {
      cache.evict({ fieldName: 'battleReports' });
      cache.gc();
    },
  });
  // Delete asks once more in place, as the page opens no dialogs.
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [analyze, { data: preview, loading: analyzing, error: previewError }] =
    useBattleReportPreviewLazyQuery({ fetchPolicy: 'network-only' });

  const fail = (e: unknown) =>
    setError(e instanceof Error ? e.message : String(e));

  const createNew = async (rows: RangeRowValue[]) => {
    setError(null);
    try {
      const result = await create({
        variables: { ranges: rows.map(toRangeInput) },
      });
      const id = result.data?.createBattleReport.id;
      if (id) router.push(`/battle-reports/${id}`);
    } catch (e) {
      fail(e);
    }
  };

  const deleteReport = async () => {
    setError(null);
    try {
      await remove({ variables: { id: report.id } });
      router.push('/battle-reports');
    } catch (e) {
      fail(e);
      setConfirmingDelete(false);
    }
  };

  // The creator's way out, apart from the rest at the button row's far end:
  // the danger red ground, with the white lettering every other button has.
  const deleteControls = report.canEdit && (
    <span className="flex flex-wrap items-center gap-1 ml-auto">
      {confirmingDelete ? (
        <>
          <span className="mr-2 text-sm text-ink-muted">
            Delete this report for good?
          </span>
          <button
            type="button"
            onClick={deleteReport}
            disabled={deleting}
            className="button button-danger button-sm text-white"
          >
            {deleting ? 'Deleting...' : 'Delete'}
          </button>
          <button
            type="button"
            onClick={() => setConfirmingDelete(false)}
            disabled={deleting}
            className="button button-secondary button-sm"
          >
            Cancel
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => setConfirmingDelete(true)}
          className="button button-danger button-sm text-white"
        >
          Delete report
        </button>
      )}
    </span>
  );

  const save = async (rows: RangeRowValue[]) => {
    setError(null);
    try {
      const result = await update({
        variables: {
          id: report.id,
          ranges: rows.map(toRangeInput),
          // Only when moved here: without them the server carries the saved
          // placement over to the new ranges.
          teams: teamsChanged ? withoutEmptyTeams(teams) : undefined,
        },
      });
      const next = result.data?.updateBattleReport.teams;
      if (next) onSaved(next);
    } catch (e) {
      fail(e);
    }
  };

  if (isLoading) return null;
  if (!user) {
    return (
      <div className="flex flex-wrap items-center gap-4 p-4 border border-white/10 bg-surface">
        <p className="text-sm text-white">
          Log in with EVE Online to change these ranges or save them as a report
          of your own.
        </p>
        <AuthButton />
        {extraActions}
      </div>
    );
  }

  const initial = report.ranges.map((range) => ({
    systemId: range.solarSystem.id,
    systemName: range.solarSystem.name,
    systemRegion: range.solarSystem.constellation?.region?.name ?? '',
    systemSecurity: range.solarSystem.securityStatus,
    start: range.start,
    end: range.end,
  }));
  const common = {
    // key: the form reads `initial` once; saved ranges must reset it.
    key: JSON.stringify(initial),
    initial,
    // A failed Analyze, e.g. a range that ends before it starts, says why.
    error: error ?? previewError?.message ?? null,
    onAnalyze: (rows: RangeRowValue[]) =>
      analyze({ variables: { ranges: rows.map(toRangeInput) } }),
    analyzing,
    preview: preview?.battleReportPreview ?? null,
  };

  return (
    <div className="p-4 border border-white/10 bg-surface">
      {report.canEdit ? (
        <RangeRowsForm
          {...common}
          onSubmit={save}
          submitting={updating || creating}
          submitLabel="Update"
          busyLabel="Saving..."
          submitRequiresChange
          otherChanges={teamsChanged}
          secondaryAction={{ label: 'Create new BR', onRun: createNew }}
          extraActions={
            <>
              {extraActions}
              {deleteControls}
            </>
          }
        />
      ) : (
        <RangeRowsForm
          {...common}
          onSubmit={createNew}
          submitting={creating}
          submitLabel="Create new BR"
          extraActions={extraActions}
        />
      )}
    </div>
  );
}

function ReportView({ report }: { report: Report }) {
  // `saved` is what the server holds; `teams` is what this screen shows.
  // Only the creator can make one the other, with the ranges form's Update.
  const [saved, setSaved] = useState<Teams>(report.teams);
  const [teams, setTeams] = useState<Teams>(report.teams);
  const changed = !sameTeams(teams, saved);
  const grid = TEAM_GRID[teams.length] ?? TEAM_GRID[2];
  const [tab, setTab] = useState<TabId>('pilots');
  const { onKeyDown: onTabKeyDown } = useTabList(TAB_IDS, tab, setTab);
  // One order for every team column, so the columns still read side by side.
  const [pilotSort, setPilotSort] = useState<PilotSort>('losses');
  const [shipGrouping, setShipGrouping] = useState<ShipGrouping>('types');
  const [shipFigures, setShipFigures] = useState<ShipFigures>('lost');

  const totals = teamTotals(report.units, report.losses, teams);
  const units = byTeam(
    report.units.map((u) => ({ ...u, unitKey: u.key })),
    teams,
  );
  const pilots = byTeam(report.pilots, teams);
  const ships = shipsByTeam(report.ships, teams, report.pilots);

  return (
    <div className="space-y-4">
      <ReportHeader
        ranges={report.ranges}
        summary={report.summary}
        creator={report.creator}
        views={report.views}
      />

      <RangesEditor
        report={report}
        teams={teams}
        teamsChanged={changed}
        onSaved={(next) => {
          setSaved(next);
          setTeams(next);
        }}
        extraActions={
          <>
            {teams.length < MAX_TEAMS && (
              <button
                type="button"
                onClick={() => setTeams((current) => addTeam(current))}
                className="button button-secondary button-sm"
              >
                Add team
              </button>
            )}
            {changed && (
              <>
                <button
                  type="button"
                  onClick={() => setTeams(saved)}
                  className="button button-secondary button-sm"
                >
                  Undo
                </button>
                <span className="ml-2 text-sm text-ink-muted">
                  {report.canEdit
                    ? 'Teams changed: Update saves them.'
                    : "Changes are not saved: only the report's creator can save teams."}
                </span>
              </>
            )}
          </>
        }
      />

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

      <section>
        {/* The Most Valuable carousel's tabs: secondary buttons, the selected
            one marked by the accent border buttons.css gives aria-selected,
            arrow keys moving between them. */}
        <div className="flex items-center gap-1 mb-3">
          <div role="tablist" aria-label="Report view" className="flex gap-1">
            {TABS.map(({ id, label }) => (
              <button
                key={id}
                id={`report-tab-${id}`}
                type="button"
                role="tab"
                aria-selected={tab === id}
                aria-controls="report-panel"
                tabIndex={tab === id ? 0 : -1}
                onClick={() => setTab(id)}
                onKeyDown={onTabKeyDown}
                className="button button-secondary button-sm"
              >
                {label}
              </button>
            ))}
          </div>
          {tab === 'pilots' && (
            <div className="ml-auto">
              <Toggle
                label="Sort pilots"
                options={PILOT_SORTS}
                value={pilotSort}
                onChange={setPilotSort}
              />
            </div>
          )}
          {tab === 'ships' && (
            <div className="flex gap-1 ml-auto">
              <Toggle
                label="Group ships"
                options={SHIP_GROUPINGS}
                value={shipGrouping}
                onChange={setShipGrouping}
              />
              <Toggle
                label="Ship figures"
                options={SHIP_FIGURES}
                value={shipFigures}
                onChange={setShipFigures}
              />
            </div>
          )}
        </div>
        <div
          role="tabpanel"
          id="report-panel"
          aria-labelledby={`report-tab-${tab}`}
          // Pilots stands in team columns apart, as the team cards above
          // do: each column its own ground, so the panel has none.
          className={tab === 'pilots' ? '' : 'bg-surface'}
        >
          {tab === 'pilots' && (
            // items-start: a team column ends with its pilots, not with the
            // longest team beside it.
            <div className={`grid items-start gap-4 ${grid}`}>
              {pilots.map((rows, index) => (
                <div key={index} className="border border-white/10 bg-surface">
                  <PilotsTab pilots={rows} sortBy={pilotSort} />
                </div>
              ))}
            </div>
          )}
          {tab === 'ships' && (
            <div className={`grid ${grid} md:divide-x md:divide-white/10`}>
              {ships.map((rows, index) => (
                <ShipsTab
                  key={index}
                  ships={sortShipRows(
                    shipGrouping === 'groups' ? groupShipRows(rows) : rows,
                    shipFigures,
                  )}
                  figures={shipFigures}
                />
              ))}
            </div>
          )}
          {tab === 'timeline' && (
            <TimelineTab losses={report.losses} teams={teams} grid={grid} />
          )}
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
          Battle Report not found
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
