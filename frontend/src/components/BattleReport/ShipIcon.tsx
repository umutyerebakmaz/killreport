import ShipTierBadge from '@/components/ShipTierBadge/ShipTierBadge';
import ShipTierCorner from '@/components/ShipTierCorner/ShipTierCorner';
import EveImage from '@/components/ui/EveImage';
import { getShipTier } from '@/utils/shipTier';

export interface ShipIconType {
  id: number;
  name: string;
  metaGroupId?: number | null;
  dogmaAttributes?: { attribute_id: number; value: number }[] | null;
}

/**
 * The tier icon at the killmail row's proportion: 24px on a 64px render is
 * 3/8 of it, so 15px here on 40, 12px on 32 and 10px on 24.
 */
const BADGE_SIZE: Record<number, string> = {
  40: 'size-[15px]',
  32: 'size-3',
  24: 'size-2.5',
};

/**
 * A hull's icon with the killmail row's tech-tier corner and tier icon; an
 * empty tile when the hull is unknown. Shared by the report's Pilots and
 * Ships tabs.
 */
export default function ShipIcon({
  shipType,
  size,
}: {
  shipType: ShipIconType | null | undefined;
  size: number;
}) {
  const tier = shipType ? getShipTier(shipType) : null;
  return (
    <div
      style={{ width: size, height: size }}
      className="relative shrink-0 bg-white/5"
    >
      {shipType && (
        <>
          <ShipTierCorner tier={tier} />
          {tier && (
            <div className="absolute top-0 left-0 z-20">
              <ShipTierBadge
                tier={tier}
                className={BADGE_SIZE[size] ?? 'size-3'}
              />
            </div>
          )}
          <EveImage
            kind="ship"
            id={shipType.id}
            name={shipType.name}
            size={size}
          />
        </>
      )}
    </div>
  );
}
