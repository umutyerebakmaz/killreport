'use client';

import DateInput from '@/components/ui/DateInput';
import { useSearchSolarSystemsQuery } from '@/generated/graphql';
import { useDebounce } from '@/hooks/useDebounce';
import { displayToIso, isoToDisplay } from '@/utils/battleReport';
import { toISODate } from '@/utils/date';
import { PlusIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { useState } from 'react';

const MAX_ROWS = 5;

// Row ids only need to be unique and stable; a module counter keeps refs out of render.
let rowKeyCounter = 0;
const newKey = () => rowKeyCounter++;

/** ISO 8601 -> the UTC `{ date: YYYY-MM-DD, time: HH:mm }` the fields hold. */
function splitIso(iso: string): { date: string; time: string } {
  if (!iso) return { date: '', time: '' };
  const [date, time] = isoToDisplay(iso).split(' ');
  return { date, time };
}

/**
 * One UTC moment: the app's own `DateInput` for the day, beside a plain
 * `HH:mm` field. A native datetime picker paints its panel in the browser's
 * grey and the visitor's language; `DateInput` exists to avoid exactly that.
 */
function DateTimeField({
  id,
  label,
  date,
  time,
  onChange,
}: {
  id: string;
  label: string;
  date: string;
  time: string;
  onChange: (patch: { date?: string; time?: string }) => void;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        id={`${id}-label`}
        className="block mb-1 text-xs font-medium text-ink-muted"
      >
        {label}
      </label>
      <div className="flex gap-1">
        <div className="flex-1 min-w-0">
          <DateInput
            id={id}
            value={date}
            max={toISODate(new Date())}
            onChange={(next) => onChange({ date: next })}
            className="input w-full"
          />
        </div>
        <input
          type="text"
          inputMode="numeric"
          aria-label={`${label} time`}
          placeholder="HH:mm"
          maxLength={5}
          value={time}
          onChange={(e) => onChange({ time: e.target.value })}
          className="input w-20 text-center tabular-nums"
        />
      </div>
    </div>
  );
}

export interface RangeRowInitial {
  systemId: number | null;
  systemName?: string;
  /** ISO 8601, or empty for a blank row. */
  start: string;
  end: string;
}

export interface RangeRowValue {
  systemId: number;
  start: string;
  end: string;
}

interface RangeRowsFormProps {
  initial: RangeRowInitial[];
  onSubmit: (rows: RangeRowValue[]) => void;
  submitting: boolean;
  error: string | null;
}

interface Row {
  key: number;
  systemId: number | null;
  systemName: string;
  start: { date: string; time: string };
  end: { date: string; time: string };
}

function SystemPicker({
  id,
  systemId,
  systemName,
  onSelect,
}: {
  id: string;
  systemId: number | null;
  systemName: string;
  onSelect: (id: number | null, name: string) => void;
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
      <span className="chip">
        <span className="font-medium truncate">
          {systemName || `System ${systemId}`}
        </span>
        <button
          type="button"
          onClick={() => onSelect(null, '')}
          className="button button-ghost p-1"
          aria-label="Change solar system"
        >
          <XMarkIcon className="w-4 h-4" />
        </button>
      </span>
    );
  }

  return (
    <div className="relative">
      <input
        type="text"
        id={id}
        aria-label="Solar system"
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
              onClick={() => onSelect(system.id, system.name)}
              className="menu-row w-full text-left"
            >
              <span className="font-medium text-white">{system.name}</span>
              {system.constellation?.region?.name && (
                <span className="ml-2 text-sm text-ink-muted">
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
}: RangeRowsFormProps) {
  const [rows, setRows] = useState<Row[]>(() =>
    (initial.length > 0
      ? initial
      : [{ systemId: null, start: '', end: '' }]
    ).map((row) => ({
      key: newKey(),
      systemId: row.systemId,
      systemName: row.systemName ?? '',
      start: splitIso(row.start),
      end: splitIso(row.end),
    })),
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  const update = (key: number, patch: Partial<Row>) =>
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );

  const addRow = () =>
    setRows((current) => [
      ...current,
      {
        key: newKey(),
        systemId: null,
        systemName: '',
        start: splitIso(''),
        end: splitIso(''),
      },
    ]);

  const removeRow = (key: number) =>
    setRows((current) => current.filter((row) => row.key !== key));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const values: RangeRowValue[] = [];
    for (const [index, row] of rows.entries()) {
      const label = `Row ${index + 1}`;
      if (row.systemId === null) {
        setValidationError(`${label}: choose a solar system.`);
        return;
      }
      const start = displayToIso(`${row.start.date} ${row.start.time}`);
      const end = displayToIso(`${row.end.date} ${row.end.time}`);
      if (!start || !end) {
        setValidationError(
          `${label}: enter a start and end date and time (UTC).`,
        );
        return;
      }
      values.push({ systemId: row.systemId, start, end });
    }
    setValidationError(null);
    onSubmit(values);
  };

  const shownError = validationError ?? error;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {rows.map((row, index) => (
        <div
          key={row.key}
          role="group"
          aria-label={`Range ${index + 1}`}
          className="grid items-end gap-3 md:grid-cols-[1.2fr_1.4fr_1.4fr_auto]"
        >
          <div>
            <label
              htmlFor={`range-system-${row.key}`}
              className="block mb-1 text-xs font-medium text-ink-muted"
            >
              Solar system
            </label>
            <SystemPicker
              id={`range-system-${row.key}`}
              systemId={row.systemId}
              systemName={row.systemName}
              onSelect={(systemId, systemName) =>
                update(row.key, { systemId, systemName })
              }
            />
          </div>
          <DateTimeField
            id={`range-start-${row.key}`}
            label="Start (UTC)"
            date={row.start.date}
            time={row.start.time}
            onChange={(patch) =>
              update(row.key, { start: { ...row.start, ...patch } })
            }
          />
          <DateTimeField
            id={`range-end-${row.key}`}
            label="End (UTC)"
            date={row.end.date}
            time={row.end.time}
            onChange={(patch) =>
              update(row.key, { end: { ...row.end, ...patch } })
            }
          />
          <button
            type="button"
            onClick={() => removeRow(row.key)}
            disabled={rows.length === 1}
            className="button button-ghost"
            aria-label="Remove row"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>
      ))}

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={addRow}
          disabled={rows.length >= MAX_ROWS}
          className="button button-ghost"
          aria-label="Add row"
        >
          <PlusIcon className="w-4 h-4" />
          Add row
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="button button-secondary"
        >
          {submitting ? 'Creating...' : 'Create battle report'}
        </button>
      </div>

      {shownError && (
        <p role="alert" className="text-sm text-red-400">
          {shownError}
        </p>
      )}
    </form>
  );
}
