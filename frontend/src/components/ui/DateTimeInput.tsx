'use client';

import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronUpIcon,
} from '@heroicons/react/20/solid';
import { useId } from 'react';

import Calendar from '@/components/ui/Calendar';
import { formatDateLabel } from '@/utils/date';

const pad = (n: number) => String(n).padStart(2, '0');

/** `HH:mm` -> minutes past midnight; an empty time counts as 00:00. */
const toMinutes = (time: string) => {
  const [h = 0, m = 0] = time ? time.split(':').map(Number) : [];
  return h * 60 + m;
};

/** One number of the clock between an up and a down arrow. */
function Stepper({
  label,
  value,
  onStep,
}: {
  label: string;
  value: string;
  onStep: (delta: 1 | -1) => void;
}) {
  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={() => onStep(1)}
        className="button button-ghost button-icon"
        aria-label={`Increase ${label}`}
      >
        <ChevronUpIcon aria-hidden="true" className="size-4" />
      </button>
      <span
        aria-label={label}
        className="w-8 py-1 text-sm font-medium text-center text-white tabular-nums"
      >
        {value}
      </span>
      <button
        type="button"
        onClick={() => onStep(-1)}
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
 * then the hour and the minute under it, each stepped with an up and a down
 * arrow. Everything is UTC, like the calendar itself — the value is the day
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

  const stepHour = (delta: 1 | -1) =>
    onChange({
      date,
      time: `${pad((hour + delta + 24) % 24)}:${pad(minute)}`,
    });
  const stepMinute = (delta: 1 | -1) =>
    onChange({
      date,
      time: `${pad(hour)}:${pad((minute + delta + 60) % 60)}`,
    });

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
              <Stepper label="hour" value={pad(hour)} onStep={stepHour} />
              <span className="text-sm font-medium text-ink-muted">:</span>
              <Stepper label="minute" value={pad(minute)} onStep={stepMinute} />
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
