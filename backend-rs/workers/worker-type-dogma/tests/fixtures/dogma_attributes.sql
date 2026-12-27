-- The real shape of `dogma_attributes`, generated, not hand-written:
--
--   pg_dump --schema-only --table=dogma_attributes --no-owner --no-privileges "$DATABASE_URL" \
--     | tr -d '\r' | grep -Ev '^(--|\\(un)?restrict|SET |SELECT pg_catalog\.set_config)' | grep -v '^$'
--
-- against a database with every migration in backend/prisma/migrations
-- applied. `tr` strips the CR a Windows pg_dump ends its lines with, which
-- would keep the filter from matching. The filter drops comments,
-- psql-only \restrict lines and session settings: an empty search_path
-- would outlive the fixture on its connection.
-- Regenerate it after a migration that touches this table.
CREATE TABLE public.dogma_attributes (
    id integer NOT NULL,
    name text NOT NULL,
    display_name text,
    description text,
    unit_id integer,
    icon_id integer,
    default_value double precision,
    published boolean DEFAULT true NOT NULL,
    stackable boolean DEFAULT false NOT NULL,
    high_is_good boolean DEFAULT false NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);
ALTER TABLE ONLY public.dogma_attributes
    ADD CONSTRAINT dogma_attributes_pkey PRIMARY KEY (id);
CREATE INDEX dogma_attributes_name_idx ON public.dogma_attributes USING btree (name);
CREATE INDEX dogma_attributes_published_idx ON public.dogma_attributes USING btree (published);
