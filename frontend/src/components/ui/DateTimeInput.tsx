'use client';

import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronUpIcon,
} from '@heroicons/react/20/solid';
import { useId, useState } from 'react';

import Calendar from '@/components/ui/Calendar';
import { formatDateLabel } from '@/utils/date';

const pad = (n: number) => String(n).padStart(2, '0');

/** `HH:mm` -> minutes past midnight; an empty time counts as 00:00. */
const toMinutes = (time: string) => {
  const [h = 0, m = 0] = time ? time.split(':').map(Number) : [];
  return h * 60 + m;
};

/**
 * One number of the clock: typed into directly, or stepped with the arrows
 * above and below it (and the keyboard's up and down keys). Stepping wraps
 * within the number, 23 -> 00. What is typed is held as a draft and taken
 * on Enter or on leaving the field; a number out of range is dropped and
 * the field goes back to the value it had.
 */
function Stepper({
  label,
  value,
  max,
  onSet,
}: {
  label: string;
  value: number;
  max: number;
  onSet: (next: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const step = (delta: 1 | -1) => {
    setDraft(null);
    onSet((value + delta + max + 1) % (max + 1));
  };
  const commit = () => {
    if (draft !== null && /^\d{1,2}$/.test(draft) && Number(draft) <= max) {
      onSet(Number(draft));
    }
    setDraft(null);
  };

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={() => step(1)}
        className="button button-ghost button-icon"
        aria-label={`Increase ${label}`}
      >
        <ChevronUpIcon aria-hidden="true" className="size-4" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        maxLength={2}
        aria-label={label}
        value={draft ?? pad(value)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, ''))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            step(e.key === 'ArrowUp' ? 1 : -1);
          }
        }}
        className="input w-10 px-0 py-1 text-center tabular-nums"
      />
      <button
        type="button"
        onClick={() => step(-1)}
        className="button button-ghost button-icon"
        aria-label={`Decrease ${label}`}
      >
        <ChevronDownIcon aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}

interface DateTimeInputProps {
  /** `YYYY-MM-DD`, or empty. */
  date: string;
  /** `HH:mm`, or empty. */
  time: string;
  onChange: (next: { date: string; time: string }) => void;
  id?: string;
  min?: string;
  max?: string;
  className?: string;
  'aria-label'?: string;
}

/**
 * `DateInput` with the time of day in the same panel: the app's calendar,
 * then the hour and the minute under it, each typed into or stepped with an
 * up and a down arrow. Everything is UTC, like the calendar itself — the value is the day
 * and the time as given, never converted through the visitor's zone.
 *
 * Picking a day does not close the panel, because the time is still to come;
 * a day picked while no time is set starts at 00:00. Stepping wraps within
 * the day (23 -> 00, 59 -> 00) and the minute never carries into the hour,
 * so each arrow moves exactly the number it sits on. Naming follows
 * `DateInput`: `aria-labelledby` chains the field's label and the visible
 * value into one accessible name.
 */
export default function DateTimeInput({
  date,
  time,
  onChange,
  id,
  min,
  max,
  className = '',
  'aria-label': ariaLabel,
}: DateTimeInputProps) {
  const generatedId = useId();
  const buttonId = id ?? generatedId;
  const valueId = `${buttonId}-value`;
  const hiddenLabelId = ariaLabel ? `${buttonId}-name` : undefined;
  const labelId = hiddenLabelId ?? (id ? `${id}-label` : undefined);

  const current = toMinutes(time);
  const hour = Math.floor(current / 60);
  const minute = current % 60;
  const shown = date ? `${formatDateLabel(date)} ${time || '--:--'}` : '';

  const setHour = (h: number) =>
    onChange({ date, time: `${pad(h)}:${pad(minute)}` });
  const setMinute = (m: number) =>
    onChange({ date, time: `${pad(hour)}:${pad(m)}` });

  return (
    <Popover>
      {hiddenLabelId && (
        <span id={hiddenLabelId} className="sr-only">
          {ariaLabel}
        </span>
      )}
      <PopoverButton
        id={buttonId}
        aria-labelledby={labelId ? `${labelId} ${valueId}` : undefined}
        className={`group grid cursor-pointer grid-cols-1 py-2.5 pr-2 pl-4 text-left text-sm font-medium text-white ${className}`}
      >
        <span
          id={valueId}
          className={`col-start-1 row-start-1 pr-6 truncate tabular-nums ${
            shown ? '' : 'text-ink-muted'
          }`}
        >
          {shown || 'Select date and time'}
        </span>
        <CalendarIcon
          aria-hidden="true"
          className="self-center col-start-1 row-start-1 text-ink-muted size-5 justify-self-end sm:size-4"
        />
      </PopoverButton>

      <PopoverPanel
        transition
        anchor="bottom start"
        className="float [--anchor-gap:--spacing(1)] data-leave:transition data-leave:duration-100 data-leave:ease-in data-closed:data-leave:opacity-0"
      >
        {({ close }) => (
          <>
            <Calendar
              value={date}
              min={min}
              max={max}
              onSelect={(iso) =>
                onChange({ date: iso, time: iso && !time ? '00:00' : time })
              }
            />
            <div className="flex items-center gap-2 px-3 pb-3">
              <span className="mr-auto text-xs text-ink-muted">Time (UTC)</span>
              <Stepper label="hour" value={hour} max={23} onSet={setHour} />
              <span className="text-sm font-medium text-ink-muted">:</span>
              <Stepper
                label="minute"
                value={minute}
                max={59}
                onSet={setMinute}
              />
              <button
                type="button"
                onClick={() => close()}
                className="ml-2 button button-ghost"
              >
                Done
              </button>
            </div>
          </>
        )}
      </PopoverPanel>
    </Popover>
  );
}
