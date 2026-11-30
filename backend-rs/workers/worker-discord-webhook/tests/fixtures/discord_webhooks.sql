-- The real shape of `discord_webhooks`, generated, not hand-written:
--
--   pg_dump --schema-only --table=discord_webhooks --no-owner --no-privileges "$DATABASE_URL" \
--     | tr -d '\r' | grep -v '^--' | grep -v '^.restrict \|^.unrestrict ' | grep -v '^SET ' \
--     | grep -v '^SELECT pg_catalog' | grep -v '^$'
--
-- against a database with every migration in backend/prisma/migrations
-- applied. `pg_dump --table` leaves out the enum the table uses, so its
-- CREATE TYPE is added by hand below, with the values
-- `enum_range(NULL::"TrackedEntityType")` returns.
-- Regenerate it after a migration that touches this table.
CREATE TYPE public."TrackedEntityType" AS ENUM ('CHARACTER', 'CORPORATION', 'ALLIANCE');
CREATE TABLE public.discord_webhooks (
    id integer NOT NULL,
    user_id integer NOT NULL,
    entity_type public."TrackedEntityType" NOT NULL,
    entity_id integer NOT NULL,
    url text NOT NULL,
    name text,
    disabled_at timestamp(3) without time zone,
    active_since timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE SEQUENCE public.discord_webhooks_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.discord_webhooks_id_seq OWNED BY public.discord_webhooks.id;
ALTER TABLE ONLY public.discord_webhooks ALTER COLUMN id SET DEFAULT nextval('public.discord_webhooks_id_seq'::regclass);
ALTER TABLE ONLY public.discord_webhooks
    ADD CONSTRAINT discord_webhooks_pkey PRIMARY KEY (id);
CREATE INDEX discord_webhooks_entity_type_entity_id_idx ON public.discord_webhooks USING btree (entity_type, entity_id);
CREATE INDEX discord_webhooks_url_idx ON public.discord_webhooks USING btree (url);
CREATE UNIQUE INDEX discord_webhooks_user_id_entity_type_entity_id_key ON public.discord_webhooks USING btree (user_id, entity_type, entity_id);
ALTER TABLE ONLY public.discord_webhooks
    ADD CONSTRAINT discord_webhooks_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;
