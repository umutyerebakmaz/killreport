-- Only the tables and columns `our_counts` reads, same names and types as
-- the Prisma schema (backend/prisma/schema).
CREATE TABLE public.types (
    id integer PRIMARY KEY,
    group_id integer NOT NULL
);

CREATE TABLE public.killmails (
    killmail_id integer PRIMARY KEY,
    killmail_time timestamp(3) without time zone NOT NULL
);

CREATE TABLE public.victims (
    killmail_id integer PRIMARY KEY,
    character_id integer,
    ship_type_id integer NOT NULL
);

CREATE TABLE public.attackers (
    id bigserial PRIMARY KEY,
    killmail_id integer NOT NULL,
    character_id integer
);
