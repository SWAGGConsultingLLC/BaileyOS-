-- Signal Ark share counts. Reuses visit_events and visit_category_totals.
-- Not applied live by this change. The owner's assistant applies it after merge.
-- Do not apply this file from the app.
--
-- Categories:
--   share_linkedin, share_x, share_facebook, share_reddit,
--   share_email, share_copy, share_native
-- Event rows stay categorical only. No IP, cookie, user agent, device, token,
-- search text, or user identity.
-- visit_events already purges rows older than 28 days. Running totals stay.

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
    'backed_out',
    'share_linkedin',
    'share_x',
    'share_facebook',
    'share_reddit',
    'share_email',
    'share_copy',
    'share_native'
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
  ('share_linkedin', 0),
  ('share_x', 0),
  ('share_facebook', 0),
  ('share_reddit', 0),
  ('share_email', 0),
  ('share_copy', 0),
  ('share_native', 0)
on conflict (category) do nothing;

create or replace function public.record_signal_ark_share(p_category text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if p_category is null or p_category not in (
    'share_linkedin',
    'share_x',
    'share_facebook',
    'share_reddit',
    'share_email',
    'share_copy',
    'share_native'
  ) then
    raise exception 'unknown signal ark share category';
  end if;
  insert into public.visit_events (category) values (p_category);
end;
$function$;

revoke all on function public.record_signal_ark_share(text) from public, anon, authenticated;
grant execute on function public.record_signal_ark_share(text) to service_role;

comment on function public.record_signal_ark_share(text) is
  'Records one categorical Signal Ark share. No IP, cookie, user agent, device, token, or search text.';
