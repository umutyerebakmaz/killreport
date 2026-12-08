'use client';

import { IntelReportTtl } from '@/generated/graphql';
import { useState } from 'react';

const DURATIONS: { ttl: IntelReportTtl; label: string }[] = [
  { ttl: IntelReportTtl.OneHour, label: '1 hour' },
  { ttl: IntelReportTtl.OneDay, label: '24 hours' },
  { ttl: IntelReportTtl.OneWeek, label: '7 days' },
];

interface IntelShareBarProps {
  onShare: (ttl: IntelReportTtl) => void;
  sharing: boolean;
  /** The shared report's address, once there is one. */
  link: string | null;
}

/** Picks how long a shared report lives, shares it, and shows the link. */
export default function IntelShareBar({
  onShare,
  sharing,
  link,
}: IntelShareBarProps) {
  const [ttl, setTtl] = useState(IntelReportTtl.OneDay);
  const [copied, setCopied] = useState(false);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex">
        {DURATIONS.map((d) => (
          <button
            key={d.ttl}
            type="button"
            aria-pressed={ttl === d.ttl}
            onClick={() => setTtl(d.ttl)}
            className={`button button-sm ${ttl === d.ttl ? 'button-primary' : 'button-ghost'}`}
          >
            {d.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={sharing}
        onClick={() => onShare(ttl)}
        className="button button-sm button-primary"
      >
        Share
      </button>
      {link && (
        <>
          <input
            readOnly
            aria-label="Report link"
            value={link}
            onFocus={(e) => e.currentTarget.select()}
            className="input min-w-0 flex-1"
          />
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(link);
              setCopied(true);
            }}
            className="button button-sm button-outline"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </>
      )}
    </div>
  );
}
