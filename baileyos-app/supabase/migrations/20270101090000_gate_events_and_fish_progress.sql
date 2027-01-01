-- Gate event counts and Living Archive fish-game progress.
-- Not applied live by this change. The owner's assistant applies it after merge.
-- Do not apply this file from the app.
--
-- Visit categories added here (documented names):
--   gate_shown  : a gate overlay or page was shown
--   gate_yes    : the visitor confirmed 18 or older
--   gate_no     : the visitor chose No
--   backed_out  : the visitor left or used Back out
-- Event rows stay categorical only. No IP, cookie, user agent, device, or token.
-- visit_events already purges rows older than 28 days. Running totals stay in
-- visit_category_totals.
--
-- Constraint rewrite is idempotent and keeps every category already allowed,
-- including logged_out_visitor, logged_in, blocked, and the canon_* categories
-- added by 20270101080000. Apply this file after that canon visit counter file.
-- Inserts go through record_gate_event (SECURITY DEFINER) or the service role.

do $$
declare
  events_def text;
  totals_def text;
  allowed text[] := array[
    'logged_out_visitor',
    'logged_in',
    'blocked',
    'canon_reader',
    'canon_app',
    'canon_download',
    'gate_shown',
    'gate_yes',
    'gate_no',
    'backed_out'
  ];
  current_cat text;
begin
  select pg_get_constraintdef(c.oid) into events_def
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
   where n.nspname = 'public'
     and t.relname = 'visit_events'
     and c.conname = 'visit_events_category_check';

  if events_def is not null then
    for current_cat in
      select distinct m[1]
        from regexp_matches(events_def, '''([a-z0-9_]+)''', 'g') as m
    loop
      if current_cat is not null and not (current_cat = any (allowed)) then
        allowed := allowed || current_cat;
      end if;
    end loop;
  end if;

  select pg_get_constraintdef(c.oid) into totals_def
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
   where n.nspname = 'public'
     and t.relname = 'visit_category_totals'
     and c.conname = 'visit_category_totals_category_check';

  if totals_def is not null then
    for current_cat in
      select distinct m[1]
        from regexp_matches(totals_def, '''([a-z0-9_]+)''', 'g') as m
    loop
      if current_cat is not null and not (current_cat = any (allowed)) then
        allowed := allowed || current_cat;
      end if;
    end loop;
  end if;

  execute 'alter table public.visit_events drop constraint if exists visit_events_category_check';
  execute format(
    'alter table public.visit_events add constraint visit_events_category_check check (category = any (%L::text[]))',
    allowed
  );

  execute 'alter table public.visit_category_totals drop constraint if exists visit_category_totals_category_check';
  execute format(
    'alter table public.visit_category_totals add constraint visit_category_totals_category_check check (category = any (%L::text[]))',
    allowed
  );
end $$;

insert into public.visit_category_totals (category, total)
values
  ('gate_shown', 0),
  ('gate_yes', 0),
  ('gate_no', 0),
  ('backed_out', 0)
on conflict (category) do nothing;

create or replace function public.record_gate_event(p_category text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if p_category is null or p_category not in ('gate_shown', 'gate_yes', 'gate_no', 'backed_out') then
    raise exception 'unknown gate event category';
  end if;
  insert into public.visit_events (category) values (p_category);
end;
$function$;

revoke all on function public.record_gate_event(text) from public, anon, authenticated;
grant execute on function public.record_gate_event(text) to service_role;

comment on function public.record_gate_event(text) is
  'Records one categorical gate event. No IP, cookie, user agent, device, or token.';

-- Fish-game progress for one verified LinkedIn suite subject.
-- Stores only score, best round, badges, and updated_at.
-- Playing never grants Steward, age-gate access, or a seat.

create table if not exists public.living_archive_progress (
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

comment on table public.living_archive_progress is
  'Living Archive fish-game progress for one verified LinkedIn suite subject. Score, best round, badges, and updated_at only.';

alter table public.living_archive_progress enable row level security;
alter table public.living_archive_progress force row level security;

revoke all on table public.living_archive_progress from public, anon, authenticated;
grant select, insert, update on table public.living_archive_progress to authenticated;
grant select, insert, update, delete on table public.living_archive_progress to service_role;

drop policy if exists living_archive_progress_select_own on public.living_archive_progress;
drop policy if exists living_archive_progress_insert_own on public.living_archive_progress;
drop policy if exists living_archive_progress_update_own on public.living_archive_progress;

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

-- Categorical Steward override acts. Subject, time, and reason code only.
-- No name, email, birth year, or other personal data.

create table if not exists public.age_gate_override_acts (
  id bigint generated always as identity primary key,
  subject_id uuid not null,
  reason_code text not null,
  created_at timestamptz not null default now(),
  constraint age_gate_override_acts_reason check (reason_code in ('steward-override'))
);

comment on table public.age_gate_override_acts is
  'Categorical Age Gate Steward override acts. Subject, time, and reason code only.';

alter table public.age_gate_override_acts enable row level security;
alter table public.age_gate_override_acts force row level security;

revoke all on table public.age_gate_override_acts from public, anon, authenticated;
grant select, insert on table public.age_gate_override_acts to service_role;
