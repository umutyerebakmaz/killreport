/**
 * Kill-date price info for the killmail page: every type a killmail names
 * (the victim's hull and each item), priced on that killmail's UTC day by
 * the SQL function `kill_date_prices`, with the group and blueprint flag the
 * unit-price rules in `utils/unit-price.ts` need.
 *
 * Batched for the killmailPrices DataLoader: one query for every killmail a
 * request asks about, a LATERAL call per killmail. Not cached: an unsettled
 * price changes during the day, and a page costs a single query.
 */

import prisma from '@services/prisma';
import type { PriceInfo } from '@utils/unit-price';

interface PriceRow {
  killmail_id: number;
  type_id: number;
  price: number | string;
  group_id: number | null;
  is_blueprint: boolean;
}

export async function getKillmailPriceInfo(
  killmailIds: number[],
): Promise<Map<number, Map<number, PriceInfo>>> {
  const result = new Map<number, Map<number, PriceInfo>>();
  if (killmailIds.length === 0) return result;

  // killmail_time is a timestamp without time zone holding UTC, so its date
  // is the UTC kill day.
  const rows = await prisma.$queryRaw<PriceRow[]>`
    SELECT k.killmail_id,
           p.type_id,
           p.price,
           t.group_id,
           COALESCE(lower(c.name) = 'blueprint', false) AS is_blueprint
    FROM killmails k
    JOIN victims v ON v.killmail_id = k.killmail_id
    CROSS JOIN LATERAL kill_date_prices(
      ARRAY(
        SELECT v.ship_type_id
        UNION
        SELECT i.item_type_id
        FROM killmail_items i
        WHERE i.killmail_id = k.killmail_id
      ),
      k.killmail_time::date
    ) p
    LEFT JOIN types t ON t.id = p.type_id
    LEFT JOIN item_groups g ON g.id = t.group_id
    LEFT JOIN categories c ON c.id = g.category_id
    WHERE k.killmail_id = ANY(${killmailIds}::int[])
  `;

  for (const row of rows) {
    let byType = result.get(row.killmail_id);
    if (!byType) {
      byType = new Map();
      result.set(row.killmail_id, byType);
    }
    byType.set(row.type_id, {
      price: Number(row.price),
      groupId: row.group_id,
      isBlueprint: row.is_blueprint,
    });
  }

  return result;
}
