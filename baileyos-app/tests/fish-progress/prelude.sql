-- Local fixture only. Hosted Supabase already has these roles and auth.uid().
create schema if not exists auth;

create table if not exists auth.users (
  id uuid primary key,
  email text
);

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;
end $$;

grant anon to current_user;
grant authenticated to current_user;
grant service_role to current_user;
grant usage on schema public to anon, authenticated, service_role;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;

create table public.living_archive_progress (
  subject_id uuid primary key,
  score integer not null default 0,
  best_round integer not null default 0,
  badges text[] not null default '{}',
  updated_at timestamptz not null default now(),
  constraint living_archive_progress_score check (score >= 0),
  constraint living_archive_progress_best_round check (best_round >= 0),
  constraint living_archive_progress_badges check (
    badges <@ array[
      'first_sync',
      'orbit_keeper',
      'archive_pulse',
      'gold_gear'
    ]::text[]
  )
);

alter table public.living_archive_progress enable row level security;
alter table public.living_archive_progress force row level security;

revoke all on table public.living_archive_progress from public, anon, authenticated;
grant select, insert, update on table public.living_archive_progress to authenticated;
grant select, insert, update, delete on table public.living_archive_progress to service_role;

create policy living_archive_progress_select_own
  on public.living_archive_progress
  for select
  to authenticated
  using (subject_id = auth.uid());

create policy living_archive_progress_insert_own
  on public.living_archive_progress
  for insert
  to authenticated
  with check (subject_id = auth.uid());

create policy living_archive_progress_update_own
  on public.living_archive_progress
  for update
  to authenticated
  using (subject_id = auth.uid())
  with check (subject_id = auth.uid());

insert into public.living_archive_progress (subject_id, score, best_round, badges)
values
  ('11111111-1111-1111-1111-111111111111', 160, 4, array['first_sync']),
  ('22222222-2222-2222-2222-222222222222', 960, 6, array['first_sync', 'orbit_keeper']);
