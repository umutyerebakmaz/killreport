'use client';

import RollingNumber from '@/components/RollingNumber/RollingNumber';
import { Loader } from '@/components/Loader/Loader';
import RegionMap from '@/components/RegionMap/RegionMap';
import Card from '@/components/ui/Card';
import RankNumber from '@/components/ui/RankNumber';
import Tooltip from '@/components/Tooltip/Tooltip';
import Link from 'next/link';
import { ReactNode } from 'react';

export interface TopRegion {
  id: number;
  name: string;
  killCount: number;
}

export interface TopRegionsCardProps {
  title: string;
  subtitle?: ReactNode;
  regions: TopRegion[];
  loading?: boolean;
  emptyText?: string;
}

export default function TopRegionsCard({
  title,
  subtitle,
  regions,
  loading = false,
  emptyText = 'No regions yet',
}: TopRegionsCardProps) {
  const header = (
    <div className="flex items-center justify-between gap-3">
      <h3 className="card-title">{title}</h3>
      {subtitle && (
        <span className="text-xs text-ink-muted shrink-0">{subtitle}</span>
      )}
    </div>
  );

  if (loading) {
    return (
      <Card header={header}>
        <div className="flex items-center justify-center py-12">
          <Loader size="lg" />
        </div>
      </Card>
    );
  }

  return (
    <Card header={header}>
      {regions.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-12 text-ink-faint">
          <p className="text-sm font-medium text-center">{emptyText}</p>
        </div>
      ) : (
        <div className="flex flex-col divide-y divide-white/5">
          {regions.map((region, index) => (
            <div key={region.id} className="card-row">
              <div className="flex items-center gap-3">
                <RankNumber rank={index + 1} />

                <RegionMap
                  regionId={region.id}
                  regionName={region.name}
                  size={32}
                  className="shrink-0"
                />

                <div className="flex items-center justify-between flex-1 min-w-0 gap-2">
                  <Tooltip
                    content="Show region info"
                    className="w-full! min-w-0"
                  >
                    <Link
                      href={`/regions/${region.id}`}
                      className="block min-w-0 font-medium text-ink-muted truncate hover:text-accent-link"
                      prefetch={false}
                    >
                      {region.name}
                    </Link>
                  </Tooltip>
                  <span className="text-base font-medium text-ink-muted tabular-nums whitespace-nowrap shrink-0">
                    <RollingNumber value={region.killCount} />
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
