import EveImage from '@/components/ui/EveImage';
import {
  corporationLabel,
  killsLabel,
  pilotDamage,
  pilotLabel,
  pilotLossValue,
  sortPilots,
  UNKNOWN_SHIP,
} from '@/utils/battleReport';
import { formatISK } from '@/utils/formatISK';
import Link from 'next/link';

export interface PilotRow {
  characterId: number;
  unitKey: string;
  corporationId: number;
  character?: { id: number; name: string } | null;
  corporation?: { id: number; name: string; ticker: string } | null;
  alliance?: { id: number; name: string; ticker: string } | null;
  ships: {
    shipType?: { id: number; name: string } | null;
    damageDealt: number;
    kills: number;
    lossValue?: number | null;
    lossKillmailId?: number | null;
  }[];
}

export default function PilotsTab({ pilots }: { pilots: PilotRow[] }) {
  if (pilots.length === 0) {
    return (
      <p className="p-4 text-sm text-ink-muted">No pilots on this team.</p>
    );
  }
  return (
    <ul className="divide-y divide-white/5">
      {sortPilots(pilots).map((pilot) => (
        <li key={pilot.characterId} className="px-4 py-2">
          <div className="flex items-center gap-3">
            <EveImage
              kind="character"
              id={pilot.characterId}
              name={pilotLabel(pilot)}
              size={32}
            />
            <div className="flex-1 min-w-0">
              <div className="text-sm text-white truncate">
                {pilotLabel(pilot)}
              </div>
              <div className="text-xs truncate text-ink-muted">
                {corporationLabel(pilot)}
                {pilot.alliance && ` · ${pilot.alliance.name}`}
              </div>
            </div>
            <div className="text-xs text-right tabular-nums text-ink-muted">
              <div>{formatISK(pilotLossValue(pilot))} ISK lost</div>
              <div>
                {Math.round(pilotDamage(pilot)).toLocaleString('en-US')} damage
              </div>
            </div>
          </div>
          <ul className="mt-1 ml-11 space-y-0.5 text-xs text-ink-muted">
            {pilot.ships.map((ship, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-gray-300">
                  {ship.shipType?.name ?? UNKNOWN_SHIP}
                </span>
                <span className="tabular-nums">
                  {Math.round(ship.damageDealt).toLocaleString('en-US')} dmg
                </span>
                {ship.kills > 0 && <span>{killsLabel(ship.kills)}</span>}
                {ship.lossKillmailId ? (
                  <Link
                    href={`/killmails/${ship.lossKillmailId}`}
                    prefetch={false}
                    className="text-red-400 hover:underline"
                  >
                    {ship.lossValue
                      ? `lost ${formatISK(ship.lossValue)}`
                      : 'lost'}
                  </Link>
                ) : (
                  <span>survived</span>
                )}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
