'use client';

import Loader from '@/components/Loader';
import RollingNumber from '@/components/RollingNumber/RollingNumber';
import WorkerCard from '@/components/WorkerCard/WorkerCard';
import { useWorkerStatusSubscriptionSubscription } from '@/generated/graphql';
import {
  PARKING_QUEUE,
  WAIT_QUEUE,
  parkedMessages,
  splitWorkerCards,
  summarize,
  toWorkerCards,
  type WorkerCardData,
} from '@/utils/workerCards';
import { useId, type ReactNode } from 'react';

// Format large numbers (e.g., 593100 -> "593.1K")
function formatNumber(num: number): string {
  if (num >= 1000000) {
    return `${(num / 1000000).toFixed(1)}M`;
  } else if (num >= 1000) {
    return `${(num / 1000).toFixed(1)}K`;
  }
  return num.toString();
}

function formatDatabaseSize(megabytes: number): string {
  return megabytes >= 1024
    ? `${(megabytes / 1024).toFixed(2)} GB`
    : `${megabytes.toFixed(2)} MB`;
}

export default function WorkersPage() {
  const { data, loading, error } = useWorkerStatusSubscriptionSubscription();

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-100">
        <div className="text-center">
          <p className="text-danger">Error connecting to worker status</p>
          <p className="mt-2 text-sm text-ink-muted">{error.message}</p>
          <button
            onClick={() => window.location.reload()}
            className="button button-primary mt-4"
          >
            Reconnect
          </button>
        </div>
      </div>
    );
  }

  const status = data?.workerStatusUpdates;

  if (loading || !status) {
    return (
      <Loader
        size="lg"
        text="Connecting to worker status..."
        className="min-h-100"
      />
    );
  }

  const cards = toWorkerCards(status);
  const { attention, groups } = splitWorkerCards(cards);
  const parked = parkedMessages(status.queues);
  const waiting =
    status.queues.find((queue) => queue.name === WAIT_QUEUE)?.messageCount ?? 0;
  const pending = cards.reduce((sum, card) => sum + card.messageCount, 0);
  const summary = summarize(cards, parked, status.redis?.connected === false);

  return (
    <div className="space-y-8">
      <h1 className="sr-only">Worker Status Monitor</h1>

      <div className="flex flex-col gap-6 p-6 card lg:flex-row lg:items-center lg:justify-between">
        <div>
          {/* EVE's red on bg-surface measures 3.93:1, under the 4.5 floor;
              accepted per the contrast trade-off in the palette spec. */}
          <h2
            className={`text-lg font-medium ${
              summary.healthy ? 'text-success' : 'text-danger'
            }`}
          >
            {summary.text}
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Last updated: {new Date(status.timestamp).toLocaleString('en-US')}
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:shrink-0">
          <StatCard label="Pending Jobs" value={pending} />
          <StatCard
            label="Database Size"
            value={formatDatabaseSize(status.databaseSizeMB)}
          />
        </div>
      </div>

      {attention.length > 0 && (
        <Section title={`Needs attention (${attention.length})`}>
          <CardGrid cards={attention} />
        </Section>
      )}

      {groups.map((group) => (
        <Section
          key={group.title}
          title={group.title}
          subtitle={group.subtitle}
        >
          <CardGrid cards={group.queues} />
        </Section>
      ))}

      <Section
        title="Retry queues"
        subtitle="Failed messages waiting for another try, and those that gave up after 5"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Waiting" value={waiting} title={WAIT_QUEUE} />
          <StatCard
            label="Parked"
            value={parked}
            title={PARKING_QUEUE}
            danger={parked > 0}
          />
        </div>
      </Section>

      {status.redis && (
        <Section
          title="Redis"
          subtitle={
            status.redis.connected ? (
              'Connected'
            ) : (
              <span className="text-danger">Disconnected</span>
            )
          }
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
            <StatCard label="Cached Keys" value={status.redis.totalKeys} />
            <StatCard
              label="Connected Clients"
              value={status.redis.connectedClients}
            />
            <StatCard
              label="Total Commands"
              value={formatNumber(status.redis.totalCommandsProcessed)}
            />
            <StatCard
              label="Commands/sec"
              value={status.redis.commandsPerSecond}
            />
            <StatCard label="Memory Used" value={status.redis.memoryUsage} />
          </div>
        </Section>
      )}
    </div>
  );
}

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="text-xl font-medium text-white">
        {title}
      </h2>
      {subtitle && <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function CardGrid({ cards }: { cards: WorkerCardData[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <WorkerCard key={card.name} card={card} />
      ))}
    </div>
  );
}

function StatCard({
  label,
  value,
  title,
  danger = false,
}: {
  label: string;
  value: string | number;
  title?: string;
  danger?: boolean;
}) {
  return (
    <div className="p-4 border border-white/5 bg-surface-inset" title={title}>
      <div className="text-sm font-medium text-ink-muted">{label}</div>
      <div
        className={`mt-1 text-2xl font-bold tabular-nums ${danger ? 'text-danger' : 'text-white'}`}
      >
        <RollingNumber value={value} />
      </div>
    </div>
  );
}
