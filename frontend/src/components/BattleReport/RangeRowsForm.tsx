'use client';

import SecurityStatus from '@/components/SecurityStatus/SecurityStatus';
import Collapse from '@/components/ui/Collapse';
import DateTimeInput from '@/components/ui/DateTimeInput';
import { useSearchSolarSystemsQuery } from '@/generated/graphql';
import { useDebounce } from '@/hooks/useDebounce';
import { displayToIso, isoToDisplay } from '@/utils/battleReport';
import { formatISK } from '@/utils/formatISK';
import { toISODate } from '@/utils/date';
import { PlusIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { useMemo, useState, type ReactNode } from 'react';

const MAX_ROWS = 10;
// How long a row takes to slide open or shut: the team rows' move buttons'
// duration-200 ease-out, the motion this form is matched to.
const ROW_FOLD_MS = 200;

// Row ids only need to be unique and stable; a module counter keeps refs out of render.
let rowKeyCounter = 0;
const newKey = () => rowKeyCounter++;

/** ISO 8601 -> the UTC `{ date: YYYY-MM-DD, time: HH:mm }` the fields hold. */
function splitIso(iso: string): { date: string; time: string } {
  if (!iso) return { date: '', time: '' };
  const [date, time] = isoToDisplay(iso).split(' ');
  return { date, time };
}

/** One UTC moment, picked in a single panel: the day, then the time. */
function DateTimeField({
  id,
  label,
  labelClassName,
  date,
  time,
  onChange,
}: {
  id: string;
  label: string;
  labelClassName: string;
  date: string;
  time: string;
  onChange: (next: { date: string; time: string }) => void;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        id={`${id}-label`}
        className={`block mb-1 text-xs font-medium text-ink-muted ${labelClassName}`}
      >
        {label}
      </label>
      <DateTimeInput
        id={id}
        date={date}
        time={time}
        max={toISODate(new Date())}
        onChange={onChange}
        className="input w-full"
      />
    </div>
  );
}

export interface RangeRowInitial {
  systemId: number | null;
  systemName?: string;
  systemRegion?: string;
  systemSecurity?: number | null;
  /** ISO 8601, or empty for a blank row. */
  start: string;
  end: string;
}

export interface RangeRowValue {
  systemId: number;
  start: string;
  end: string;
}

/** What one row's range holds, from the preview query; null past the limit. */
export interface RangeRowPreview {
  killCount: number;
  pilotCount?: number | null;
  iskLost?: number | null;
  firstKillAt?: string | null;
  lastKillAt?: string | null;
}

export interface RangeRowsPreview {
  killCount: number;
  withinLimits: boolean;
  ranges: RangeRowPreview[];
}

interface RangeRowsFormProps {
  initial: RangeRowInitial[];
  onSubmit: (rows: RangeRowValue[]) => void;
  submitting: boolean;
  error: string | null;
  /** The submit button's label, and its label while submitting. */
  submitLabel?: string;
  busyLabel?: string;
  /** Submit stays off until the rows differ from `initial` or `otherChanges`. */
  submitRequiresChange?: boolean;
  /** Something outside the rows changed that submit also saves, e.g. teams. */
  otherChanges?: boolean;
  /** A second button that takes the same checked rows, e.g. Create new BR. */
  secondaryAction?: { label: string; onRun: (rows: RangeRowValue[]) => void };
  /** More buttons at the end of the action row, e.g. the page's Add team. */
  extraActions?: ReactNode;
  /**
   * The buttons as a toolbar above the rows' box, as the report page's tabs
   * stand above their panel; otherwise they sit under the rows.
   */
  actionsAbove?: boolean;
  /** Asks the page for a preview of the checked rows (Analyze). */
  onAnalyze?: (rows: RangeRowValue[]) => void;
  analyzing?: boolean;
  /** The preview of the rows last analysed; shown only while they still match. */
  preview?: RangeRowsPreview | null;
}

const hhmm = (iso: string) => isoToDisplay(iso).split(' ')[1];

/** One row's preview, in its own box below the rows: what Analyze found. */
function RowPreview({
  system,
  row,
}: {
  system: Pick<Row, 'systemName' | 'systemRegion' | 'systemSecurity'>;
  row: RangeRowPreview;
}) {
  let text: string;
  if (row.killCount === 0) text = 'No killmails in this range.';
  else if (row.pilotCount == null || row.iskLost == null)
    text = `${row.killCount} killmails`;
  else {
    text = `${row.killCount} killmails · ${row.pilotCount} pilots · ${formatISK(row.iskLost)} ISK lost`;
    if (row.firstKillAt && row.lastKillAt)
      text += ` · ${hhmm(row.firstKillAt)}–${hhmm(row.lastKillAt)}`;
  }
  return (
    <li className="p-3 border border-white/10 bg-surface">
      <div className="flex items-baseline gap-2 text-sm">
        <span className="text-white truncate">{system.systemName}</span>
        {system.systemSecurity != null && (
          <SecurityStatus
            securityStatus={system.systemSecurity}
            size="inherit"
          />
        )}
        {system.systemRegion && (
          <span className="text-blue-400 truncate">{system.systemRegion}</span>
        )}
      </div>
      <p
        role="status"
        className={`mt-1 text-sm ${row.killCount === 0 ? 'text-red-400' : 'text-ink-muted'}`}
      >
        {text}
      </p>
    </li>
  );
}

interface Row {
  key: number;
  systemId: number | null;
  systemName: string;
  systemRegion: string;
  systemSecurity: number | null;
  start: { date: string; time: string };
  end: { date: string; time: string };
}

/** What identifies the rows' contents, without their React keys. */
const rowsKey = (rows: Row[]) =>
  rows.map(({ systemId, start, end }) => [systemId, start, end]);

function SystemPicker({
  id,
  systemId,
  systemName,
  systemRegion,
  systemSecurity,
  onSelect,
}: {
  id: string;
  systemId: number | null;
  systemName: string;
  systemRegion: string;
  systemSecurity: number | null;
  onSelect: (
    id: number | null,
    name: string,
    region: string,
    security: number | null,
  ) => void;
}) {
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 500);
  const { data } = useSearchSolarSystemsQuery({
    variables: { search: debounced, limit: 10 },
    skip: debounced.length < 3,
  });
  const items = search.length >= 3 ? (data?.solarSystems?.items ?? []) : [];

  if (systemId !== null) {
    return (
      // Same ground and height as the date fields beside it, so the row
      // stays level once a system is picked.
      <div className="flex items-center w-full gap-2 py-2 pl-3 pr-2 text-sm bg-white/5 sm:leading-6">
        <span className="text-white truncate">
          {systemName || `System ${systemId}`}
        </span>
        {systemSecurity != null && (
          <SecurityStatus securityStatus={systemSecurity} size="inherit" />
        )}
        {systemRegion && (
          <span className="text-blue-400 truncate">{systemRegion}</span>
        )}
        <button
          type="button"
          onClick={() => onSelect(null, '', '', null)}
          className="ml-auto button button-ghost p-1"
          aria-label="Change solar system"
        >
          <XMarkIcon className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <input
        type="text"
        id={id}
        aria-label="Solar System"
        placeholder="Type at least 3 letters"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="input"
      />
      {items.length > 0 && (
        <div className="absolute z-50 w-full mt-1 overflow-y-auto float max-h-64">
          {items.map((system) => (
            <button
              key={system.id}
              type="button"
              onClick={() =>
                onSelect(
                  system.id,
                  system.name,
                  system.constellation?.region?.name ?? '',
                  system.securityStatus ?? null,
                )
              }
              className="menu-row w-full text-left"
            >
              <span className="font-medium text-white">{system.name}</span>
              {system.securityStatus != null && (
                <span className="ml-2">
                  <SecurityStatus
                    securityStatus={system.securityStatus}
                    size="inherit"
                  />
                </span>
              )}
              {system.constellation?.region?.name && (
                <span className="ml-2 text-sm text-blue-400">
                  {system.constellation.region.name}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function RangeRowsForm({
  initial,
  onSubmit,
  submitting,
  error,
  submitLabel = 'Create battle report',
  busyLabel = 'Creating...',
  submitRequiresChange = false,
  otherChanges = false,
  secondaryAction,
  onAnalyze,
  analyzing = false,
  preview,
  extraActions,
  actionsAbove = false,
}: RangeRowsFormProps) {
  const [rows, setRows] = useState<Row[]>(() =>
    (initial.length > 0
      ? initial
      : [{ systemId: null, start: '', end: '' }]
    ).map((row) => ({
      key: newKey(),
      systemId: row.systemId,
      systemName: row.systemName ?? '',
      systemRegion: row.systemRegion ?? '',
      systemSecurity: row.systemSecurity ?? null,
      start: splitIso(row.start),
      end: splitIso(row.end),
    })),
  );
  const [leaving, setLeaving] = useState<ReadonlySet<number>>(new Set());
  // Rows still sliding open after Add row: they clip until they are open.
  const [entering, setEntering] = useState<ReadonlySet<number>>(new Set());
  const liveRows = useMemo(
    () => rows.filter((row) => !leaving.has(row.key)),
    [rows, leaving],
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  // The rows as they were when first shown, and when last analysed: submit
  // can wait for a change, and a preview of other rows must not show.
  const [initialRows] = useState(() => JSON.stringify(rowsKey(rows)));
  const [analysedRows, setAnalysedRows] = useState<string | null>(null);
  const currentRows = useMemo(
    () => JSON.stringify(rowsKey(liveRows)),
    [liveRows],
  );
  const rangesChanged = currentRows !== initialRows;
  const shownPreview = preview && analysedRows === currentRows ? preview : null;

  const update = (key: number, patch: Partial<Row>) =>
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );

  // A new row starts at the last row's times: most fights spread over
  // neighbouring systems in the same hours, so only the system is new.
  const addRow = () => {
    const key = newKey();
    setEntering((current) => new Set(current).add(key));
    setTimeout(
      () =>
        setEntering((current) => {
          const next = new Set(current);
          next.delete(key);
          return next;
        }),
      ROW_FOLD_MS,
    );
    setRows((current) => {
      const live = current.filter((row) => !leaving.has(row.key));
      const last = live[live.length - 1];
      return [
        ...current,
        {
          key,
          systemId: null,
          systemName: '',
          systemRegion: '',
          systemSecurity: null,
          start: last ? { ...last.start } : splitIso(''),
          end: last ? { ...last.end } : splitIso(''),
        },
      ];
    });
  };

  // A removed row folds shut before it leaves the state. Until then it is
  // out of everything the form reads: the checks, the preview, the count.
  const removeRow = (key: number) => {
    setLeaving((current) => new Set(current).add(key));
    setTimeout(() => {
      setRows((current) => current.filter((row) => row.key !== key));
      setLeaving((current) => {
        const next = new Set(current);
        next.delete(key);
        return next;
      });
    }, ROW_FOLD_MS);
  };

  /** The rows as values, or null after showing what is missing. */
  const checkedRows = (): RangeRowValue[] | null => {
    const values: RangeRowValue[] = [];
    for (const [index, row] of liveRows.entries()) {
      const label = `Row ${index + 1}`;
      if (row.systemId === null) {
        setValidationError(`${label}: choose a solar system.`);
        return null;
      }
      const start = displayToIso(`${row.start.date} ${row.start.time}`);
      const end = displayToIso(`${row.end.date} ${row.end.time}`);
      if (!start || !end) {
        setValidationError(`${label}: enter a start and end date and time.`);
        return null;
      }
      values.push({ systemId: row.systemId, start, end });
    }
    setValidationError(null);
    return values;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const values = checkedRows();
    if (values) onSubmit(values);
  };

  const run = (action: (rows: RangeRowValue[]) => void) => () => {
    const values = checkedRows();
    if (values) action(values);
  };

  const analyze = () => {
    const values = checkedRows();
    if (!values || !onAnalyze) return;
    setAnalysedRows(currentRows);
    onAnalyze(values);
  };

  const shownError = validationError ?? error;

  const actions = (
    <div
      className={
        actionsAbove
          ? 'flex flex-wrap items-center gap-1 mb-3'
          : 'flex items-center gap-3'
      }
    >
      <button
        type="button"
        onClick={addRow}
        disabled={liveRows.length >= MAX_ROWS}
        className="button button-secondary button-sm"
        aria-label="Add row"
      >
        <PlusIcon className="w-4 h-4" />
        Add row
      </button>
      {onAnalyze && (
        <button
          type="button"
          onClick={analyze}
          disabled={analyzing}
          className="button button-secondary button-sm"
        >
          {analyzing ? 'Analyzing...' : 'Analyze'}
        </button>
      )}
      <button
        type="submit"
        disabled={
          submitting ||
          (submitRequiresChange && !rangesChanged && !otherChanges)
        }
        className="button button-secondary button-sm"
      >
        {submitting ? busyLabel : submitLabel}
      </button>
      {secondaryAction && (
        <button
          type="button"
          onClick={run(secondaryAction.onRun)}
          disabled={submitting}
          className="button button-secondary button-sm"
        >
          {secondaryAction.label}
        </button>
      )}
      {extraActions}
    </div>
  );

  return (
    <form onSubmit={handleSubmit}>
      {actionsAbove && actions}
      <div
        className={
          actionsAbove
            ? 'p-4 space-y-4 border border-white/10 bg-surface'
            : 'space-y-4'
        }
      >
        {/* mb-0 lifts the form's gap: each row and the analysis carry their
          own bottom space, so a row folds shut together with its gap. */}
        <div className="mb-0">
          {/* On wide screens the column names sit once above the rows, outside
            them, so adding or removing a row never moves them. Each row keeps
            its own labels for stacked screens and screen readers. */}
          <div
            aria-hidden
            className="hidden gap-3 mb-1 text-xs font-medium md:grid text-ink-muted md:grid-cols-[1.5fr_1fr_1fr_auto]"
          >
            <span>Solar System</span>
            <span>Start</span>
            <span>End</span>
            {/* The remove button's width, so the columns line up. */}
            <span className="w-6" />
          </div>
          <div>
            {rows.map((row, index) => {
              const isLeaving = leaving.has(row.key);
              const isEntering = entering.has(row.key);
              const labelClassName = 'md:sr-only';
              return (
                <div
                  key={row.key}
                  aria-hidden={isLeaving}
                  inert={isLeaving}
                  className={`grid transition-[grid-template-rows,opacity,translate] duration-200 ease-out motion-reduce:transition-none ${
                    isLeaving
                      ? 'grid-rows-[0fr] opacity-0 -translate-y-2'
                      : 'grid-rows-[1fr] opacity-100'
                  } ${
                    // A new row starts shut and slides open as it first paints.
                    isEntering
                      ? 'starting:grid-rows-[0fr] starting:opacity-0 starting:-translate-y-2'
                      : ''
                  }`}
                >
                  {/* Clips only while it slides: the system search list hangs
                  below its row and must not be cut off once it is open. No
                  padding here: padding does not shrink with the grid row, so
                  the row would stop 16px short of shut and then snap. */}
                  <div
                    className={`min-h-0 ${isLeaving || isEntering ? 'overflow-hidden' : ''}`}
                  >
                    <div
                      role="group"
                      aria-label={`Range ${index + 1}`}
                      className="grid items-end gap-3 pb-4 md:grid-cols-[1.5fr_1fr_1fr_auto]"
                    >
                      <div>
                        <label
                          htmlFor={`range-system-${row.key}`}
                          className={`block mb-1 text-xs font-medium text-ink-muted ${labelClassName}`}
                        >
                          Solar System
                        </label>
                        <SystemPicker
                          id={`range-system-${row.key}`}
                          systemId={row.systemId}
                          systemName={row.systemName}
                          systemRegion={row.systemRegion}
                          systemSecurity={row.systemSecurity}
                          onSelect={(
                            systemId,
                            systemName,
                            systemRegion,
                            systemSecurity,
                          ) =>
                            update(row.key, {
                              systemId,
                              systemName,
                              systemRegion,
                              systemSecurity,
                            })
                          }
                        />
                      </div>
                      <DateTimeField
                        id={`range-start-${row.key}`}
                        label="Start"
                        labelClassName={labelClassName}
                        date={row.start.date}
                        time={row.start.time}
                        onChange={(patch) => update(row.key, { start: patch })}
                      />
                      <DateTimeField
                        id={`range-end-${row.key}`}
                        label="End"
                        labelClassName={labelClassName}
                        date={row.end.date}
                        time={row.end.time}
                        onChange={(patch) => update(row.key, { end: patch })}
                      />
                      <button
                        type="button"
                        onClick={() => removeRow(row.key)}
                        disabled={liveRows.length === 1}
                        className="mb-2 button button-ghost p-1 justify-self-start"
                        aria-label="Remove row"
                      >
                        <XMarkIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Slides open below the rows. It keeps the last preview while it
          closes, so the boxes fold away rather than vanish. */}
          <Collapse open={shownPreview !== null}>
            {preview && (
              <ul
                aria-label="Analysis"
                className="grid gap-3 pb-4 md:grid-cols-2"
              >
                {liveRows.map(
                  (row, index) =>
                    preview.ranges[index] && (
                      <RowPreview
                        key={row.key}
                        system={row}
                        row={preview.ranges[index]}
                      />
                    ),
                )}
              </ul>
            )}
          </Collapse>
        </div>

        {shownPreview && shownPreview.killCount > 5000 && (
          <p className="text-sm text-red-400">
            These ranges hold {shownPreview.killCount} killmails; a report holds
            at most 5000.
          </p>
        )}

        {!actionsAbove && actions}

        {shownError && (
          <p role="alert" className="text-sm text-red-400">
            {shownError}
          </p>
        )}
      </div>
    </form>
  );
}
