-- Private Data Nest place and pins, one nest per signed-in member.
-- NOT APPLIED. Waiting on the owner's go. The app does not run this file.
-- Public live feeds are not stored here. Only the member's saved place and pins.
-- subject_id is the verified suite subject. No name, address, or email is stored.
-- The saved place is the member's own city or area, with coordinates coarsened to 2 decimals.
-- Pins older than 28 days are removed on read or write. There is no cron.
-- Anon and authenticated have no access. The app reads and writes with the service role
-- and always filters by the signed-in subject.

create table public.landing_stone_private_nests (
  subject_id uuid primary key,
  place_label text not null,
  lat double precision not null,
  lon double precision not null,
  updated_at timestamptz not null default now(),
  constraint landing_stone_private_nests_label check (
    char_length(btrim(place_label)) between 1 and 80
    and place_label = btrim(place_label)
  ),
  constraint landing_stone_private_nests_lat check (
    lat between -90 and 90
    and lat = round(lat::numeric, 2)
  ),
  constraint landing_stone_private_nests_lon check (
    lon between -180 and 180
    and lon = round(lon::numeric, 2)
  )
);

create table public.landing_stone_private_nest_pins (
  id bigint generated always as identity primary key,
  subject_id uuid not null,
  feed_id text not null,
  title text not null,
  source_name text not null,
  source_url text not null,
  issued_at timestamptz,
  created_at timestamptz not null default now(),
  constraint landing_stone_private_nest_pins_feed check (char_length(btrim(feed_id)) between 1 and 160),
  constraint landing_stone_private_nest_pins_title check (char_length(btrim(title)) between 1 and 200),
  constraint landing_stone_private_nest_pins_source check (char_length(btrim(source_name)) between 1 and 120),
  constraint landing_stone_private_nest_pins_url check (source_url like 'https://%')
);

create index landing_stone_private_nest_pins_subject_created
  on public.landing_stone_private_nest_pins (subject_id, created_at desc);

comment on table public.landing_stone_private_nests is
  'Private Data Nest place for one verified suite subject. Coarsened area only. No name, address, or email.';
comment on table public.landing_stone_private_nest_pins is
  'Private Data Nest pins for one verified suite subject. Pins older than 28 days are removed on read or write.';

alter table public.landing_stone_private_nests enable row level security;
alter table public.landing_stone_private_nests force row level security;
alter table public.landing_stone_private_nest_pins enable row level security;
alter table public.landing_stone_private_nest_pins force row level security;

revoke all on table public.landing_stone_private_nests from public, anon, authenticated, service_role;
revoke all on table public.landing_stone_private_nest_pins from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.landing_stone_private_nests to service_role;
grant select, insert, delete on table public.landing_stone_private_nest_pins to service_role;
