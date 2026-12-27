-- The real shape of the nine universe tables, generated, not hand-written:
--
--   pg_dump --schema-only --no-owner --no-privileges \
--     -t regions -t constellations -t solar_systems -t stars -t stargates \
--     -t stations -t planets -t moons -t asteroid_belts "$DATABASE_URL" \
--     | tr -d '\r' | grep -Ev '^(--|\\(un)?restrict|SET |SELECT pg_catalog\.set_config)' | grep -v '^$'
--
-- against a database with every migration in backend/prisma/migrations
-- applied. One file with every foreign key, because the chain's order rests
-- on them. The filter is explained in queue-missing-groups' fixtures.
-- Regenerate it after a migration that touches one of these tables.
CREATE TABLE public.asteroid_belts (
    asteroid_belt_id integer NOT NULL,
    name text,
    solar_system_id integer NOT NULL,
    planet_id integer NOT NULL,
    orbit_index integer,
    position_x double precision,
    position_y double precision,
    position_z double precision
);
CREATE TABLE public.constellations (
    constellation_id integer NOT NULL,
    name text NOT NULL,
    region_id integer,
    position_x double precision,
    position_y double precision,
    position_z double precision
);
CREATE TABLE public.moons (
    moon_id integer NOT NULL,
    name text,
    solar_system_id integer NOT NULL,
    planet_id integer NOT NULL,
    orbit_index integer,
    position_x double precision,
    position_y double precision,
    position_z double precision
);
CREATE TABLE public.planets (
    planet_id integer NOT NULL,
    name text,
    solar_system_id integer NOT NULL,
    type_id integer,
    orbit_index integer,
    position_x double precision,
    position_y double precision,
    position_z double precision
);
CREATE TABLE public.regions (
    region_id integer NOT NULL,
    name text NOT NULL,
    description text
);
CREATE TABLE public.solar_systems (
    system_id integer NOT NULL,
    name text NOT NULL,
    constellation_id integer,
    security_status double precision,
    security_class text,
    star_id integer,
    position_x double precision,
    position_y double precision,
    position_z double precision,
    position_2d_x double precision,
    position_2d_y double precision
);
CREATE TABLE public.stargates (
    stargate_id integer NOT NULL,
    name text,
    solar_system_id integer NOT NULL,
    destination_system_id integer,
    destination_stargate_id integer,
    type_id integer,
    position_x double precision,
    position_y double precision,
    position_z double precision
);
CREATE TABLE public.stars (
    star_id integer NOT NULL,
    name text,
    solar_system_id integer NOT NULL,
    type_id integer,
    spectral_class text,
    temperature integer,
    radius double precision,
    age double precision,
    luminosity double precision
);
CREATE TABLE public.stations (
    station_id integer NOT NULL,
    name text,
    solar_system_id integer NOT NULL,
    type_id integer,
    owner_corporation_id integer,
    race_id integer,
    reprocessing_efficiency double precision,
    reprocessing_stations_take double precision,
    office_rental_cost double precision,
    max_dockable_ship_volume double precision,
    services text[],
    position_x double precision,
    position_y double precision,
    position_z double precision
);
ALTER TABLE ONLY public.asteroid_belts
    ADD CONSTRAINT asteroid_belts_pkey PRIMARY KEY (asteroid_belt_id);
ALTER TABLE ONLY public.constellations
    ADD CONSTRAINT constellations_pkey PRIMARY KEY (constellation_id);
ALTER TABLE ONLY public.moons
    ADD CONSTRAINT moons_pkey PRIMARY KEY (moon_id);
ALTER TABLE ONLY public.planets
    ADD CONSTRAINT planets_pkey PRIMARY KEY (planet_id);
ALTER TABLE ONLY public.regions
    ADD CONSTRAINT regions_pkey PRIMARY KEY (region_id);
ALTER TABLE ONLY public.solar_systems
    ADD CONSTRAINT solar_systems_pkey PRIMARY KEY (system_id);
ALTER TABLE ONLY public.stargates
    ADD CONSTRAINT stargates_pkey PRIMARY KEY (stargate_id);
ALTER TABLE ONLY public.stars
    ADD CONSTRAINT stars_pkey PRIMARY KEY (star_id);
ALTER TABLE ONLY public.stations
    ADD CONSTRAINT stations_pkey PRIMARY KEY (station_id);
CREATE INDEX asteroid_belts_planet_id_orbit_index_asteroid_belt_id_idx ON public.asteroid_belts USING btree (planet_id, orbit_index, asteroid_belt_id);
CREATE INDEX asteroid_belts_solar_system_id_idx ON public.asteroid_belts USING btree (solar_system_id);
CREATE INDEX constellations_region_id_idx ON public.constellations USING btree (region_id);
CREATE INDEX moons_planet_id_orbit_index_moon_id_idx ON public.moons USING btree (planet_id, orbit_index, moon_id);
CREATE INDEX moons_solar_system_id_idx ON public.moons USING btree (solar_system_id);
CREATE UNIQUE INDEX planets_planet_id_solar_system_id_key ON public.planets USING btree (planet_id, solar_system_id);
CREATE INDEX planets_solar_system_id_orbit_index_planet_id_idx ON public.planets USING btree (solar_system_id, orbit_index, planet_id);
CREATE INDEX solar_systems_constellation_id_idx ON public.solar_systems USING btree (constellation_id);
CREATE INDEX stargates_destination_system_id_idx ON public.stargates USING btree (destination_system_id);
CREATE INDEX stargates_solar_system_id_stargate_id_idx ON public.stargates USING btree (solar_system_id, stargate_id);
CREATE UNIQUE INDEX stars_solar_system_id_key ON public.stars USING btree (solar_system_id);
CREATE INDEX stations_solar_system_id_station_id_idx ON public.stations USING btree (solar_system_id, station_id);
ALTER TABLE ONLY public.asteroid_belts
    ADD CONSTRAINT asteroid_belts_planet_id_solar_system_id_fkey FOREIGN KEY (planet_id, solar_system_id) REFERENCES public.planets(planet_id, solar_system_id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE ONLY public.asteroid_belts
    ADD CONSTRAINT asteroid_belts_solar_system_id_fkey FOREIGN KEY (solar_system_id) REFERENCES public.solar_systems(system_id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE ONLY public.constellations
    ADD CONSTRAINT constellations_region_id_fkey FOREIGN KEY (region_id) REFERENCES public.regions(region_id) ON UPDATE CASCADE ON DELETE RESTRICT;
ALTER TABLE ONLY public.moons
    ADD CONSTRAINT moons_planet_id_solar_system_id_fkey FOREIGN KEY (planet_id, solar_system_id) REFERENCES public.planets(planet_id, solar_system_id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE ONLY public.moons
    ADD CONSTRAINT moons_solar_system_id_fkey FOREIGN KEY (solar_system_id) REFERENCES public.solar_systems(system_id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE ONLY public.planets
    ADD CONSTRAINT planets_solar_system_id_fkey FOREIGN KEY (solar_system_id) REFERENCES public.solar_systems(system_id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE ONLY public.solar_systems
    ADD CONSTRAINT solar_systems_constellation_id_fkey FOREIGN KEY (constellation_id) REFERENCES public.constellations(constellation_id) ON UPDATE CASCADE ON DELETE RESTRICT;
ALTER TABLE ONLY public.stargates
    ADD CONSTRAINT stargates_destination_system_id_fkey FOREIGN KEY (destination_system_id) REFERENCES public.solar_systems(system_id) ON UPDATE CASCADE ON DELETE SET NULL;
ALTER TABLE ONLY public.stargates
    ADD CONSTRAINT stargates_solar_system_id_fkey FOREIGN KEY (solar_system_id) REFERENCES public.solar_systems(system_id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE ONLY public.stars
    ADD CONSTRAINT stars_solar_system_id_fkey FOREIGN KEY (solar_system_id) REFERENCES public.solar_systems(system_id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE ONLY public.stations
    ADD CONSTRAINT stations_solar_system_id_fkey FOREIGN KEY (solar_system_id) REFERENCES public.solar_systems(system_id) ON UPDATE CASCADE ON DELETE CASCADE;
