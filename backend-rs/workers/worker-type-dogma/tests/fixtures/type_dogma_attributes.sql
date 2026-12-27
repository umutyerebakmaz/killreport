-- The real shape of `type_dogma_attributes`, generated, not hand-written:
--
--   pg_dump --schema-only --table=type_dogma_attributes --no-owner --no-privileges "$DATABASE_URL" \
--     | tr -d '\r' | grep -Ev '^(--|\\(un)?restrict|SET |SELECT pg_catalog\.set_config)' | grep -v '^$'
--
-- against a database with every migration in backend/prisma/migrations
-- applied. `tr` strips the CR a Windows pg_dump ends its lines with, which
-- would keep the filter from matching. The filter drops comments,
-- psql-only \restrict lines and session settings: an empty search_path
-- would outlive the fixture on its connection.
-- Regenerate it after a migration that touches this table.
CREATE TABLE public.type_dogma_attributes (
    type_id integer NOT NULL,
    attribute_id integer NOT NULL,
    value double precision NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);
ALTER TABLE ONLY public.type_dogma_attributes
    ADD CONSTRAINT type_dogma_attributes_pkey PRIMARY KEY (type_id, attribute_id);
CREATE INDEX type_dogma_attributes_attribute_id_idx ON public.type_dogma_attributes USING btree (attribute_id);
CREATE INDEX type_dogma_attributes_type_id_idx ON public.type_dogma_attributes USING btree (type_id);
ALTER TABLE ONLY public.type_dogma_attributes
    ADD CONSTRAINT type_dogma_attributes_attribute_id_fkey FOREIGN KEY (attribute_id) REFERENCES public.dogma_attributes(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE ONLY public.type_dogma_attributes
    ADD CONSTRAINT type_dogma_attributes_type_id_fkey FOREIGN KEY (type_id) REFERENCES public.types(id) ON UPDATE CASCADE ON DELETE CASCADE;
