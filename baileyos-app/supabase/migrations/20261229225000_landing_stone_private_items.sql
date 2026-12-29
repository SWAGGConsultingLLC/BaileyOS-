-- Private Landing Stone notes, one space per signed-in member.
-- Applied Dec 29, 2026 on the owner's go.
-- Live record: version 20261229225745, name landing_stone_private_items.
-- Existing shared handover rows stay in landing_stone_handovers.
-- Those shared rows are treated as the Steward's items and are not copied or deleted.
-- subject_id is the verified suite subject. No name, address, or email is stored.
-- Anon and authenticated have no access. The app reads and writes with the service role
-- and always filters by the signed-in subject.

create table public.landing_stone_private_items (
  id bigint generated always as identity primary key,
  subject_id uuid not null,
  title text not null,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint landing_stone_private_items_title check (
    char_length(btrim(title)) between 1 and 160
    and title = btrim(title)
  ),
  constraint landing_stone_private_items_body check (
    char_length(btrim(body)) between 1 and 800
    and body = btrim(body)
  )
);

create index landing_stone_private_items_subject_updated
  on public.landing_stone_private_items (subject_id, updated_at desc);

comment on table public.landing_stone_private_items is
  'Private Landing Stone notes for one verified suite subject. Not a shared workspace. No name, address, or email.';

alter table public.landing_stone_private_items enable row level security;
alter table public.landing_stone_private_items force row level security;

revoke all on table public.landing_stone_private_items from public, anon, authenticated, service_role;
grant select, insert, update on table public.landing_stone_private_items to service_role;
