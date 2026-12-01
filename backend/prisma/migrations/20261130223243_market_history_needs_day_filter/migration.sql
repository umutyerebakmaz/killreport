-- market_history_needs, narrowed for p_day. Replaces the definition in
-- 20261130222802_market_history_needs, which applied p_day only to the final
-- result, so a one-day call cost a full scan. A kill on D can need only days
-- in [D-365, D], so for p_day only kills with D in [p_day, p_day+365] are
-- read, a range killmails_killmail_time_idx serves. Rust tests load both
-- files in order; this one holds the function and nothing else.
--
-- Only killmails with values_settled = false. Per kill, D = killmail_time::date
-- (killmail_time holds UTC) and the types are the victim's ship and every
-- killmail_items.item_type_id. A day is loaded once market_history has a row
-- for it, even one with a NULL average.
--   window   [D-30, D]: every day without a row.
--   lookback [D-365, D-31]: only when the window is fully loaded and all
--            NULL; the newest 30 days without a row that are newer than the
--            newest non-NULL average there (or than D-366 when none).
-- Days on or after today's UTC date are never needed: EVE Ref has not
-- published them yet. p_day, when given, keeps only that day.
CREATE OR REPLACE FUNCTION market_history_needs(p_day date DEFAULT NULL)
RETURNS TABLE (day date, type_id int)
LANGUAGE sql
STABLE
AS $$
  WITH kills AS (
    SELECT DISTINCT k.killmail_time::date AS d, t.tid
    FROM killmails k
    CROSS JOIN LATERAL (
      SELECT v.ship_type_id FROM victims v WHERE v.killmail_id = k.killmail_id
      UNION
      SELECT i.item_type_id FROM killmail_items i WHERE i.killmail_id = k.killmail_id
    ) AS t(tid)
    WHERE NOT k.values_settled
      AND (p_day IS NULL
           OR (k.killmail_time >= p_day AND k.killmail_time < p_day + 366))
  ),
  win AS (
    SELECT k.d, k.tid, w.loaded, w.valued
    FROM kills k
    CROSS JOIN LATERAL (
      SELECT count(*) AS loaded, count(h.average) AS valued
      FROM market_history h
      WHERE h.type_id = k.tid
        AND h.date BETWEEN k.d - 30 AND k.d
    ) w
  ),
  needs AS (
    -- Window days without a row.
    SELECT w.d - o AS day, w.tid
    FROM win w
    CROSS JOIN generate_series(0, 30) AS o
    WHERE w.loaded < 31
      AND NOT EXISTS (
        SELECT 1 FROM market_history h
        WHERE h.type_id = w.tid AND h.date = w.d - o
      )
    UNION
    -- Window loaded and all NULL: the next 30 lookback days, newest first,
    -- stopping at the newest value found.
    SELECT lb.day, w.tid
    FROM win w
    CROSS JOIN LATERAL (
      SELECT w.d - o AS day
      FROM generate_series(31, 365) AS o
      WHERE w.d - o > coalesce(
          (SELECT max(h.date)
           FROM market_history h
           WHERE h.type_id = w.tid
             AND h.date BETWEEN w.d - 365 AND w.d - 31
             AND h.average IS NOT NULL),
          w.d - 366)
        AND NOT EXISTS (
          SELECT 1 FROM market_history h
          WHERE h.type_id = w.tid AND h.date = w.d - o
        )
      ORDER BY o
      LIMIT 30
    ) lb
    WHERE w.loaded = 31 AND w.valued = 0
  )
  SELECT n.day, n.tid
  FROM needs n
  WHERE n.day < (now() AT TIME ZONE 'UTC')::date
    AND (p_day IS NULL OR n.day = p_day)
$$;
