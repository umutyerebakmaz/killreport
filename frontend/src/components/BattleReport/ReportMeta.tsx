import {
  CalendarDateRangeIcon,
  ClockIcon,
  EyeIcon,
} from '@heroicons/react/24/outline';

import Tooltip from '@/components/Tooltip/Tooltip';
import { reportSpanLabel } from '@/utils/battleReport';
import { formatTimeAgo } from '@/utils/date';

/**
 * A report's when: its span with how long ago it began, how long it lasted
 * and how often it was opened. The hover targets sit above a row's report
 * link, or the hover would never reach them.
 */
export default function ReportMeta({
  start,
  end,
  duration,
  durationTip = 'Duration',
  views,
}: {
  start: string;
  end: string;
  /** Left out when there is nothing to measure. */
  duration?: string | null;
  durationTip?: string;
  views?: number;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs text-ink-muted tabular-nums">
      <span className="inline-flex items-center gap-1.5">
        <CalendarDateRangeIcon aria-hidden className="size-4 shrink-0" />
        <span>{reportSpanLabel(start, end)}</span>
        <span className="text-ink-faint">{formatTimeAgo(start)}</span>
      </span>
      {duration && (
        <span className="relative z-10">
          <Tooltip content={durationTip} position="top">
            <span
              aria-label="Duration"
              className="inline-flex items-center gap-1"
            >
              <ClockIcon aria-hidden className="size-4 shrink-0" />
              {duration}
            </span>
          </Tooltip>
        </span>
      )}
      {views !== undefined && (
        <span className="relative z-10">
          <Tooltip content="Views" position="top">
            <span aria-label="Views" className="inline-flex items-center gap-1">
              <EyeIcon aria-hidden className="size-4 shrink-0" />
              {views.toLocaleString('en-US')}
            </span>
          </Tooltip>
        </span>
      )}
    </div>
  );
}
