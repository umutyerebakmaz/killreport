import { Prisma } from '@generated/prisma/client';
import prismaWorker from '@services/prisma-worker';
import {
  hullUnitPrice,
  itemUnitPrice,
  type PriceInfo,
} from '@utils/unit-price';

type PriceRow = {
  type_id: number;
  price: number;
  settled: boolean;
  group_id: number | null;
  is_blueprint: boolean;
};

/**
 * Calculate totalValue, destroyedValue, droppedValue for a killmail, each
 * type priced on the killmail's UTC day by the SQL function
 * `kill_date_prices` (the one place the price rule lives). `settled` is true
 * when the ship's and every item's price is final; otherwise the killmail's
 * `values_settled` stays false and the daily backfill recomputes it.
 *
 * Mirrors `backend-rs/crates/killmail-value`: same arithmetic order, same
 * rounding.
 */
export async function calculateKillmailValues(killmailData: {
  killmailTime: Date | string;
  victim: { ship_type_id: number };
  items?: Array<{
    item_type_id: number;
    quantity_destroyed?: number;
    quantity_dropped?: number;
    singleton?: number;
  }>;
}): Promise<{
  totalValue: number;
  destroyedValue: number;
  droppedValue: number;
  settled: boolean;
}> {
  const items = killmailData.items || [];
  const shipTypeId = killmailData.victim.ship_type_id;

  const typeIds = [
    ...new Set([shipTypeId, ...items.map((item) => item.item_type_id)]),
  ];
  const day = new Date(killmailData.killmailTime).toISOString().slice(0, 10);

  const rows = await prismaWorker.$queryRaw<PriceRow[]>(Prisma.sql`
    SELECT p.type_id,
           p.price,
           p.settled,
           t.group_id,
           COALESCE(lower(c.name) = 'blueprint', false) AS is_blueprint
    FROM kill_date_prices(${typeIds}::int[], ${day}::date) p
    LEFT JOIN types t ON t.id = p.type_id
    LEFT JOIN item_groups g ON g.id = t.group_id
    LEFT JOIN categories c ON c.id = g.category_id
  `);

  const byType = new Map(rows.map((r) => [r.type_id, r]));
  // A type missing from the result counts as: no price, unsettled.
  const lookup = (id: number) => {
    const r = byType.get(id);
    const info: PriceInfo = {
      price: r ? Number(r.price) : 0,
      groupId: r?.group_id ?? null,
      isBlueprint: r?.is_blueprint ?? false,
    };
    return { info, settled: r?.settled ?? false };
  };

  const ship = lookup(shipTypeId);
  const shipPrice = hullUnitPrice(ship.info);

  let totalValue = shipPrice;
  let destroyedValue = shipPrice;
  let droppedValue = 0;
  let settled = ship.settled;

  for (const item of items) {
    const { info, settled: itemSettled } = lookup(item.item_type_id);
    const price = itemUnitPrice(info, item.singleton ?? null);
    const quantityDestroyed = item.quantity_destroyed || 0;
    const quantityDropped = item.quantity_dropped || 0;

    destroyedValue += price * quantityDestroyed;
    droppedValue += price * quantityDropped;
    totalValue += price * (quantityDestroyed + quantityDropped);
    settled = settled && itemSettled;
  }

  return {
    totalValue: Math.round(totalValue * 100) / 100, // Round to 2 decimals
    destroyedValue: Math.round(destroyedValue * 100) / 100,
    droppedValue: Math.round(droppedValue * 100) / 100,
    settled,
  };
}
