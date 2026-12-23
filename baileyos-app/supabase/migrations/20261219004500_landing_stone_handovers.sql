-- Versioned Landing Stone handover briefs.
-- NOT APPLIED. Waiting on Steward approval. The app does not run this file.
-- Writes stay with the service role after a steward_grants check on the exact account id.
-- Authenticated sessions may read. Anon has no access.
-- No name, address, or account id is stored.
-- Retention metadata: retain_until is 28 days after the row is written.

create table public.landing_stone_handovers (
  id bigint generated always as identity primary key,
  version integer not null unique,
  title text not null,
  locked_state text not null,
  open_decisions text not null,
  next_action text not null,
  created_at timestamptz not null default now(),
  retain_until timestamptz not null default (now() + interval '28 days'),
  constraint landing_stone_handovers_version check (version >= 1),
  constraint landing_stone_handovers_title check (char_length(btrim(title)) between 1 and 160),
  constraint landing_stone_handovers_locked check (char_length(btrim(locked_state)) between 1 and 800),
  constraint landing_stone_handovers_open check (char_length(btrim(open_decisions)) between 1 and 800),
  constraint landing_stone_handovers_next check (char_length(btrim(next_action)) between 1 and 240),
  constraint landing_stone_handovers_retain check (retain_until >= created_at)
);

create table public.landing_stone_handover_current (
  singleton integer primary key,
  handover_id bigint not null references public.landing_stone_handovers (id),
  version integer not null,
  updated_at timestamptz not null default now(),
  constraint landing_stone_handover_current_singleton check (singleton = 1),
  constraint landing_stone_handover_current_version check (version >= 1)
);

comment on table public.landing_stone_handovers is
  'Versioned Landing Stone handover briefs. No name, address, or account id. retain_until records 28-day retention metadata.';

comment on column public.landing_stone_handovers.retain_until is
  '28-day retention metadata. Rows older than 28 days are eligible for removal.';

comment on table public.landing_stone_handover_current is
  'Pointer to the current Landing Stone handover version. No name, address, or account id.';

create or replace function public.landing_stone_handovers_append_only()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if tg_op = 'UPDATE' then
    raise exception 'landing stone handovers are append-only';
  end if;
  if tg_op = 'DELETE' and old.retain_until > now() then
    raise exception 'landing stone handovers stay until the 28-day retain_until time';
  end if;
  return old;
end;
$$;

drop trigger if exists landing_stone_handovers_no_update on public.landing_stone_handovers;
create trigger landing_stone_handovers_no_update
  before update on public.landing_stone_handovers
  for each row execute function public.landing_stone_handovers_append_only();

drop trigger if exists landing_stone_handovers_retain_delete on public.landing_stone_handovers;
create trigger landing_stone_handovers_retain_delete
  before delete on public.landing_stone_handovers
  for each row execute function public.landing_stone_handovers_append_only();

alter table public.landing_stone_handovers enable row level security;
alter table public.landing_stone_handovers force row level security;
alter table public.landing_stone_handover_current enable row level security;
alter table public.landing_stone_handover_current force row level security;

revoke all on table public.landing_stone_handovers from public, anon, authenticated, service_role;
revoke all on table public.landing_stone_handover_current from public, anon, authenticated, service_role;
revoke all on function public.landing_stone_handovers_append_only() from public, anon, authenticated;

grant select on table public.landing_stone_handovers to authenticated;
grant select on table public.landing_stone_handover_current to authenticated;
grant select, insert, delete on table public.landing_stone_handovers to service_role;
grant select, insert, update on table public.landing_stone_handover_current to service_role;

create policy landing_stone_handovers_authenticated_read
  on public.landing_stone_handovers
  for select
  to authenticated
  using (true);

create policy landing_stone_handover_current_authenticated_read
  on public.landing_stone_handover_current
  for select
  to authenticated
  using (true);
