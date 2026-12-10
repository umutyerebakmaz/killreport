import EveImage from '@/components/ui/EveImage';
import type { ShipRow } from '@/utils/battleReport';
import { formatISK } from '@/utils/formatISK';

export default function ShipsTab({ ships }: { ships: ShipRow[] }) {
  if (ships.length === 0) {
    return <p className="p-4 text-sm text-ink-muted">No ships on this team.</p>;
  }
  return (
    <table className="w-full text-sm tabular-nums">
      <thead className="text-xs text-left text-ink-muted">
        <tr>
          <th className="px-4 py-2 font-normal">Ship</th>
          <th className="px-2 py-2 font-normal text-right">Pilots</th>
          <th className="px-2 py-2 font-normal text-right">Lost</th>
          <th className="px-4 py-2 font-normal text-right">ISK lost</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-white/5">
        {ships.map((ship) => (
          <tr key={ship.shipTypeId ?? 'unknown'}>
            <td className="flex items-center gap-2 px-4 py-1.5 text-white">
              {ship.shipTypeId && (
                <EveImage
                  kind="type"
                  id={ship.shipTypeId}
                  name={ship.name}
                  size={24}
                />
              )}
              {ship.name}
            </td>
            <td className="px-2 py-1.5 text-right">{ship.pilots}</td>
            <td className="px-2 py-1.5 text-right">{ship.lost}</td>
            <td className="px-4 py-1.5 text-right">
              {formatISK(ship.iskLost)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
