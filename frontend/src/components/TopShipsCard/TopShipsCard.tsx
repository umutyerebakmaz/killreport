'use client';

import RollingNumber from '@/components/RollingNumber/RollingNumber';
import { Loader } from '@/components/Loader/Loader';
import Card from '@/components/ui/Card';
import RankNumber from '@/components/ui/RankNumber';
import ShipImage from '@/components/ShipImage/ShipImage';
import { ReactNode } from 'react';

export interface TopShip {
  id: number;
  name: string;
  killCount: number;
  /** The SDE meta group, the tier source dogma lacks on many faction hulls. */
  metaGroupId: number | null;
  dogmaAttributes?: Array<{ attribute_id: number; value: number }> | null;
}

export interface TopShipsCardProps {
  title: string;
  subtitle?: ReactNode;
  ships: TopShip[];
  loading?: boolean;
  emptyText?: string;
}

export default function TopShipsCard({
  title,
  subtitle,
  ships,
  loading = false,
  emptyText = 'No ships yet',
}: TopShipsCardProps) {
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
      {ships.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-12 text-ink-faint">
          <p className="text-sm font-medium text-center">{emptyText}</p>
        </div>
      ) : (
        <div className="flex flex-col divide-y divide-white/5">
          {ships.map((ship, index) => {
            return (
              <div key={ship.id} className="card-row">
                <div className="flex items-center gap-3">
                  {/* Rank */}
                  <RankNumber rank={index + 1} />

                  <ShipImage shipType={ship} size={32} />

                  {/* Info */}
                  <div className="flex items-center justify-between flex-1 min-w-0 gap-2">
                    <span className="block min-w-0 font-medium text-ink-muted truncate">
                      {ship.name}
                    </span>

                    {/* Kill Count */}
                    <span className="text-base font-medium text-ink-muted tabular-nums whitespace-nowrap shrink-0">
                      <RollingNumber value={ship.killCount} />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
