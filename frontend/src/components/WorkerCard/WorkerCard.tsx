import RollingNumber from '@/components/RollingNumber/RollingNumber';
import Tooltip from '@/components/Tooltip/Tooltip';
import { formatTimeAgo } from '@/utils/date';
import type { WorkerCardData, WorkerState } from '@/utils/workerCards';
import type { ReactNode } from 'react';

const STATES: Record<
  WorkerState,
  { label: string; text: string; marker: string }
> = {
  stalled: { label: 'Stalled', text: 'text-danger', marker: 'bg-danger' },
  stopped: { label: 'Stopped', text: 'text-danger', marker: 'bg-danger' },
  working: { label: 'Working', text: 'text-caution', marker: 'bg-caution' },
  ready: { label: 'Ready', text: 'text-success', marker: 'bg-success' },
  running: { label: 'Running', text: 'text-success', marker: 'bg-success' },
  off: { label: 'Off', text: 'text-ink-faint', marker: 'bg-ink-faint' },
};

/** One background worker: its state, its name and what waits for it. */
export default function WorkerCard({ card }: { card: WorkerCardData }) {
  const state = STATES[card.state];
  const off = card.state === 'off';

  const body = (
    <div className="flex flex-col h-full card">
      <div className="flex-1 p-4">
        <div
          className={`flex items-center gap-2 text-xs font-medium uppercase ${state.text}`}
        >
          <span aria-hidden className={`size-2.5 shrink-0 ${state.marker}`} />
          {state.label}
        </div>
        <h3
          className={`mt-2 text-base font-medium ${off ? 'text-ink-muted' : 'text-white'}`}
        >
          {card.title}
        </h3>
        {card.workerName && (
          <p className="mt-0.5 font-mono text-xs break-all text-ink-faint">
            {card.workerName}
          </p>
        )}
      </div>
      <dl className="flex border-t divide-x border-white/10 divide-white/10">
        {card.queueName === null ? (
          <Metric label="Last progress" dim={off}>
            {card.lastProgressAt
              ? formatTimeAgo(card.lastProgressAt, true)
              : '-'}
          </Metric>
        ) : (
          <>
            <Metric label="Pending" dim={off}>
              <RollingNumber value={card.messageCount} />
            </Metric>
            <Metric label="Consumers" dim={off}>
              <RollingNumber value={card.consumerCount} />
            </Metric>
          </>
        )}
      </dl>
    </div>
  );

  return card.queueName ? (
    <Tooltip content={card.queueName} className="block! size-full!">
      {body}
    </Tooltip>
  ) : (
    body
  );
}

function Metric({
  label,
  dim,
  children,
}: {
  label: string;
  dim: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex-1 px-4 py-3">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd
        className={`mt-1 text-lg font-medium tabular-nums ${dim ? 'text-ink-faint' : 'text-white'}`}
      >
        {children}
      </dd>
    </div>
  );
}
