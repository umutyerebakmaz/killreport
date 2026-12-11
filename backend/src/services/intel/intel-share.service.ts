import redis from '@services/redis';
import { isReportId, newReportId } from '@services/report-id';
import type { IntelResult } from './types';

export type IntelReportTtl = 'ONE_HOUR' | 'ONE_DAY' | 'ONE_WEEK';

export interface StoredIntelReport {
  id: string;
  createdAt: string;
  expiresAt: string;
  result: IntelResult;
}

const TTL_SECONDS: Record<IntelReportTtl, number> = {
  ONE_HOUR: 3600,
  ONE_DAY: 86400,
  ONE_WEEK: 604800,
};

const reportKey = (id: string) => `intel:report:${id}`;

/**
 * Freezes a report in Redis for the chosen time; Redis deletes it when the
 * time is up. The record is written once and never changed.
 */
export async function saveIntelReport(
  result: IntelResult,
  ttl: IntelReportTtl,
  now: Date,
): Promise<StoredIntelReport> {
  const seconds = TTL_SECONDS[ttl];
  const report: StoredIntelReport = {
    id: newReportId(),
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + seconds * 1000).toISOString(),
    result,
  };
  await redis.setex(reportKey(report.id), seconds, JSON.stringify(report));
  return report;
}

/** null when the report expired or never existed. */
export async function loadIntelReport(
  id: string,
): Promise<StoredIntelReport | null> {
  if (!isReportId(id)) return null;
  const value = await redis.get(reportKey(id));
  return value === null ? null : (JSON.parse(value) as StoredIntelReport);
}
