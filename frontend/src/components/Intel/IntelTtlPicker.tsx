'use client';

import { IntelReportTtl } from '@/generated/graphql';

const DURATIONS: { ttl: IntelReportTtl; label: string }[] = [
  { ttl: IntelReportTtl.OneHour, label: '1 hour' },
  { ttl: IntelReportTtl.OneDay, label: '24 hours' },
  { ttl: IntelReportTtl.OneWeek, label: '7 days' },
];

interface IntelTtlPickerProps {
  value: IntelReportTtl;
  onChange: (ttl: IntelReportTtl) => void;
}

/** Picks how long a report stays reachable through its link. */
export default function IntelTtlPicker({
  value,
  onChange,
}: IntelTtlPickerProps) {
  return (
    <div className="flex" role="group" aria-label="Report lifetime">
      {DURATIONS.map((d) => (
        <button
          key={d.ttl}
          type="button"
          aria-pressed={value === d.ttl}
          onClick={() => onChange(d.ttl)}
          className={`button button-sm ${value === d.ttl ? 'button-primary' : 'button-ghost'}`}
        >
          {d.label}
        </button>
      ))}
    </div>
  );
}
