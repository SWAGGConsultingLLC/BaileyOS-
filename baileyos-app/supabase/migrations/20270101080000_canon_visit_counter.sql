-- 81 Canon visitor counter. Reuses visit_events and visit_category_totals.
-- Categories: canon_reader, canon_app, canon_download.
-- Inserts go through record_canon_visit (SECURITY DEFINER) or the service role.
-- Anon and authenticated cannot write visit_events.
-- Event rows older than 28 days are already removed by purge_old_visit_events.
-- Running totals stay in visit_category_totals.
-- Not applied live by this change. The owner's assistant applies it after merge.

alter table public.visit_events drop constraint if exists visit_events_category_check;
alter table public.visit_events
  add constraint visit_events_category_check
  check (category = any (array[
    'logged_out_visitor'::text,
    'logged_in'::text,
    'blocked'::text,
    'canon_reader'::text,
    'canon_app'::text,
    'canon_download'::text
  ]));

alter table public.visit_category_totals drop constraint if exists visit_category_totals_category_check;
alter table public.visit_category_totals
  add constraint visit_category_totals_category_check
  check (category = any (array[
    'logged_out_visitor'::text,
    'logged_in'::text,
    'blocked'::text,
    'canon_reader'::text,
    'canon_app'::text,
    'canon_download'::text
  ]));

insert into public.visit_category_totals (category, total)
values
  ('canon_reader', 0),
  ('canon_app', 0),
  ('canon_download', 0)
on conflict (category) do nothing;

create table if not exists public.canon_visit_counter (
  id boolean primary key default true check (id),
  since date not null default date '2027-01-01'
);

insert into public.canon_visit_counter (id, since)
values (true, date '2027-01-01')
on conflict (id) do nothing;

alter table public.canon_visit_counter enable row level security;
alter table public.canon_visit_counter force row level security;

revoke all on table public.canon_visit_counter from public, anon, authenticated;
grant select on table public.canon_visit_counter to service_role;

revoke all on table public.visit_events from public, anon, authenticated;
revoke all on table public.visit_category_totals from public, anon, authenticated;
grant select, insert, delete on table public.visit_events to service_role;
grant select, insert, update on table public.visit_category_totals to service_role;

create or replace function public.record_canon_visit(p_category text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if p_category is null or p_category not in ('canon_reader', 'canon_app', 'canon_download') then
    raise exception 'unknown canon visit category';
  end if;
  insert into public.visit_events (category) values (p_category);
end;
$function$;

revoke all on function public.record_canon_visit(text) from public, anon, authenticated;
grant execute on function public.record_canon_visit(text) to service_role;

comment on function public.record_canon_visit(text) is
  'Records one 81 Canon page open by category. No IP, cookie, user agent, device, or chapter.';
