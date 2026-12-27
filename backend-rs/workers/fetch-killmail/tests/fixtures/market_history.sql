-- The real shape of `market_history`, generated, not hand-written:
--
--   pg_dump --schema-only --table=market_history --no-owner --no-privileges "$DATABASE_URL" \
--     | tr -d '\r' | grep -Ev '^(--|\(un)?restrict|SET |SELECT pg_catalog\.set_config)' | grep -v '^$'
--
-- against a database with every migration in backend/prisma/migrations
-- applied. See market_prices.sql for why the filter exists.
-- Regenerate it after a migration that touches this table.
CREATE TABLE public.market_history (
    type_id integer NOT NULL,
    date date NOT NULL,
    average double precision
);
ALTER TABLE ONLY public.market_history
    ADD CONSTRAINT market_history_pkey PRIMARY KEY (type_id, date);
