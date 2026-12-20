import { QuestionMarkCircleIcon } from '@heroicons/react/24/outline';
import type { ReactNode } from 'react';

import ShipTierBadge, {
  SHIP_TIER_ICONS,
} from '@/components/ShipTierBadge/ShipTierBadge';
import ShipTierCorner from '@/components/ShipTierCorner/ShipTierCorner';
import EveImage from '@/components/ui/EveImage';
import { getShipTier } from '@/utils/shipTier';

export interface ShipImageType {
  id: number;
  name: string;
  metaGroupId?: number | null;
  dogmaAttributes?: { attribute_id: number; value: number }[] | null;
}

/**
 * A hull's render as a square tile, with its tech-tier corner and, for T2,
 * T3, faction and officer hulls, the tier icon in that corner at 3/8 of the
 * tile — the killmail row's 24px on 64px, at any size. A missing hull is the
 * same tile with a question mark. Links, tooltips and spacing stay with the
 * caller; `children` draws on top, as the battle report list's ship count.
 */
export default function ShipImage({
  shipType,
  size,
  className = '',
  imageClassName,
  priority,
  children,
}: {
  shipType: ShipImageType | null | undefined;
  size: number;
  className?: string;
  /** On the render alone: a hover fade leaves the tier corner and badge. */
  imageClassName?: string;
  priority?: boolean;
  children?: ReactNode;
}) {
  const tier = getShipTier(shipType);
  const badge = Math.round((size * 3) / 8);

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative shrink-0 bg-white/5 ${className}`}
    >
      {shipType ? (
        <>
          <ShipTierCorner tier={tier} />
          {SHIP_TIER_ICONS[tier] && (
            <div
              data-tier-badge
              style={{ width: badge, height: badge }}
              className="absolute top-0 left-0 z-20"
            >
              <ShipTierBadge tier={tier} className="size-full" />
            </div>
          )}
          <EveImage
            kind="ship"
            id={shipType.id}
            name={shipType.name}
            size={size}
            priority={priority}
            className={imageClassName}
          />
        </>
      ) : (
        <div
          data-ship-unknown
          className="flex items-center justify-center size-full"
        >
          <QuestionMarkCircleIcon
            className="text-ink-muted"
            style={{ width: size / 2, height: size / 2 }}
          />
        </div>
      )}
      {children}
    </div>
  );
}
