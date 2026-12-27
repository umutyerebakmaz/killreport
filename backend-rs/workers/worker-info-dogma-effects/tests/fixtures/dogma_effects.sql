-- The real shape of `dogma_effects`, generated, not hand-written:
--
--   pg_dump --schema-only --table=dogma_effects --no-owner --no-privileges "$DATABASE_URL" \
--     | tr -d '\r' | grep -Ev '^(--|\\(un)?restrict|SET |SELECT pg_catalog\.set_config)' | grep -v '^$'
--
-- against a database with every migration in backend/prisma/migrations
-- applied. `tr` strips the CR a Windows pg_dump ends its lines with, which
-- would keep the filter from matching. The filter drops comments,
-- psql-only \restrict lines and session settings: an empty search_path
-- would outlive the fixture on its connection.
-- Regenerate it after a migration that touches this table.
CREATE TABLE public.dogma_effects (
    id integer NOT NULL,
    name text NOT NULL,
    display_name text,
    description text,
    effect_category integer,
    pre_expression integer,
    post_expression integer,
    icon_id integer,
    published boolean DEFAULT true NOT NULL,
    is_offensive boolean DEFAULT false NOT NULL,
    is_assistance boolean DEFAULT false NOT NULL,
    disallow_auto_repeat boolean DEFAULT false NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);
ALTER TABLE ONLY public.dogma_effects
    ADD CONSTRAINT dogma_effects_pkey PRIMARY KEY (id);
CREATE INDEX dogma_effects_effect_category_idx ON public.dogma_effects USING btree (effect_category);
CREATE INDEX dogma_effects_name_idx ON public.dogma_effects USING btree (name);
CREATE INDEX dogma_effects_published_idx ON public.dogma_effects USING btree (published);
