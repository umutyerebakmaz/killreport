'use client';

import { IntelResultView } from '@/components/Intel';
import Loader from '@/components/Loader';
import { useIntelReportQuery } from '@/generated/graphql';
import Link from 'next/link';
import { use } from 'react';

const HOUR_MS = 3_600_000;

function timeLeft(expiresAt: string): string {
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return 'expired';
  const hours = Math.floor(ms / HOUR_MS);
  if (hours >= 24) return `${Math.floor(hours / 24)} d left`;
  if (hours >= 1) return `${hours} h left`;
  return `${Math.max(1, Math.round(ms / 60_000))} min left`;
}

/** `2026-12-08 21:30 UTC`. EVE time is UTC. */
const formatUtc = (iso: string) =>
  `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;

/** A shared intel report: read-only, frozen at the moment it was shared. */
export default function IntelReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data, loading, error } = useIntelReportQuery({
    variables: { id },
    fetchPolicy: 'no-cache',
  });

  if (loading) return <Loader fullHeight size="lg" text="Loading report..." />;
  if (error) return <p className="text-danger">Error: {error.message}</p>;

  const report = data?.intelReport;
  if (!report) {
    return (
      <div className="flex flex-col gap-4">
        <p>This report has expired.</p>
        <Link href="/intel" className="hover:underline">
          Make a new intel report
        </Link>
      </div>
    );
  }

  const system = report.result.dscan?.solarSystem;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="flex flex-wrap items-baseline gap-x-3 text-xl font-semibold">
        <span>Intel Report</span>
        <span className="text-sm font-normal text-ink-muted">
          {system && (
            <>
              <Link
                href={`/solar-systems/${system.id}`}
                className="hover:underline"
              >
                {system.name}
              </Link>
              {' · '}
            </>
          )}
          {formatUtc(report.createdAt)} · {timeLeft(report.expiresAt)}
        </span>
      </h1>
      <IntelResultView result={report.result} />
    </div>
  );
}
