import type { ShipRow } from '@/utils/battleReport';
import { formatISK } from '@/utils/formatISK';

import ShipImage, {
  type ShipImageType,
} from '@/components/ShipImage/ShipImage';

export type ShipsTabType = ShipImageType & { group?: { name: string } | null };

/** Column widths, shared by the heading and every row so they line up. */
const FIGURE = 'w-16 text-right shrink-0';
const VALUE = 'w-20 text-right shrink-0';

/**
 * A team's fleet by hull, the most flown first: the hull with its group
 * below, then how many pilots flew it, how many were lost and what that cost.
 * Coloured as the Pilots rows: the hull orange, a loss red.
 */
export default function ShipsTab({
  ships,
}: {
  ships: ShipRow<ShipsTabType>[];
}) {
  if (ships.length === 0) {
    return <p className="p-4 text-sm text-ink-muted">No ships on this team.</p>;
  }
  return (
    <div className="text-sm tabular-nums">
      <div className="flex items-center gap-3 px-4 py-2 text-xs text-ink-faint">
        <span className="flex-1">Ship</span>
        <span className={FIGURE}>Involved</span>
        <span className={FIGURE}>Lost</span>
        <span className={VALUE}>Loss value</span>
      </div>
      <ul className="divide-y divide-white/5">
        {ships.map((ship) => (
          <li
            key={ship.shipTypeId}
            className="flex items-center gap-3 px-4 py-2 transition-colors hover:bg-surface-inset"
          >
            <ShipImage shipType={ship.shipType} size={32} />
            <div className="flex-1 min-w-0">
              <div className="text-orange-400 truncate">{ship.name}</div>
              {ship.shipType?.group && (
                <div className="text-xs truncate text-ink-faint">
                  {ship.shipType.group.name}
                </div>
              )}
            </div>
            <span className={`${FIGURE} text-white`}>{ship.pilots}</span>
            <span
              className={`${FIGURE} ${ship.lost > 0 ? 'text-destroyed' : 'text-ink-faint'}`}
            >
              {ship.lost > 0 ? ship.lost : '-'}
            </span>
            <span
              className={`${VALUE} ${ship.iskLost > 0 ? 'text-destroyed' : 'text-ink-faint'}`}
            >
              {ship.iskLost > 0 ? formatISK(ship.iskLost) : '-'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
