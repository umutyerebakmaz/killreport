-- kill_date_prices: the unit price of each type on a kill date, the one
-- place the rule lives. Settled price:
-- docs/superpowers/specs/2026-12-01-kill-date-prices-design.md, "Fiyat kuralı".
-- Unsettled price:
-- docs/superpowers/specs/2026-12-26-price-fallback-history-design.md, "Kural".
-- Rust, Node and the resolvers all call it; Rust tests load this file with
-- include_str!, so it holds the function and nothing else.
-- Prisma does not track functions, so this produces no drift.
--
-- D = p_kill_date. Window = [D-30, D], 31 days; lookback = [D-365, D-31].
--   last   = newest non-NULL average in the window
--   median = percentile_cont(0.5) of the window's non-NULL averages
--   price  = least(last, median)                        settled
-- Window fully loaded but all NULL: the newest non-NULL average in the
-- lookback is the price, settled once every day from it to D-31 is loaded;
-- none found and all 335 lookback days loaded: 0, settled.
-- Anything else is unsettled, and the daily job recomputes it once the
-- missing days are loaded. Until then, the first of these that has a value:
--   1. least(last, median) over the window days that are loaded
--   2. the newest non-NULL average in the lookback
--   3. today's market_prices.sell, which a single outlier order can distort
--   4. 0
CREATE OR REPLACE FUNCTION kill_date_prices(p_type_ids int[], p_kill_date date)
RETURNS TABLE (type_id int, price double precision, settled boolean)
LANGUAGE sql
STABLE
AS $$
  WITH ids AS (
    SELECT DISTINCT u.tid
    FROM unnest(p_type_ids) AS u(tid)
  ),
  win AS (
    SELECT
      i.tid,
      w.loaded,
      w.median,
      (SELECT h.average
       FROM market_history h
       WHERE h.type_id = i.tid
         AND h.date BETWEEN p_kill_date - 30 AND p_kill_date
         AND h.average IS NOT NULL
       ORDER BY h.date DESC
       LIMIT 1) AS last
    FROM ids i
    CROSS JOIN LATERAL (
      SELECT
        count(*) AS loaded,
        percentile_cont(0.5) WITHIN GROUP (ORDER BY h.average) AS median
      FROM market_history h
      WHERE h.type_id = i.tid
        AND h.date BETWEEN p_kill_date - 30 AND p_kill_date
    ) w
  ),
  back AS (
    SELECT
      w.tid,
      w.loaded,
      w.median,
      w.last,
      lb.date AS back_date,
      lb.average AS back_average,
      -- Days loaded from the value found (or D-365 when none) to D-31.
      (SELECT count(*)
       FROM market_history h
       WHERE h.type_id = w.tid
         AND h.date BETWEEN coalesce(lb.date, p_kill_date - 365) AND p_kill_date - 31
      ) AS back_loaded
    FROM win w
    LEFT JOIN LATERAL (
      SELECT h.date, h.average
      FROM market_history h
      WHERE h.type_id = w.tid
        AND h.date BETWEEN p_kill_date - 365 AND p_kill_date - 31
        AND h.average IS NOT NULL
      ORDER BY h.date DESC
      LIMIT 1
    ) lb ON true
    WHERE w.loaded = 31 AND w.last IS NULL
  ),
  rule AS (
    -- Window has a value.
    SELECT w.tid, least(w.last, w.median) AS price
    FROM win w
    WHERE w.loaded = 31 AND w.last IS NOT NULL
    UNION ALL
    -- Window all NULL: lookback value, or 0 after a fully loaded empty year.
    SELECT b.tid, coalesce(b.back_average, 0)
    FROM back b
    WHERE b.back_loaded = (p_kill_date - 31) - coalesce(b.back_date, p_kill_date - 365) + 1
  )
  SELECT
    w.tid,
    coalesce(
      r.price,
      least(w.last, w.median),
      (SELECT h.average
       FROM market_history h
       WHERE h.type_id = w.tid
         AND h.date BETWEEN p_kill_date - 365 AND p_kill_date - 31
         AND h.average IS NOT NULL
       ORDER BY h.date DESC
       LIMIT 1),
      mp.sell,
      0),
    r.tid IS NOT NULL
  FROM win w
  LEFT JOIN rule r ON r.tid = w.tid
  LEFT JOIN market_prices mp ON mp.type_id = w.tid
$$;
