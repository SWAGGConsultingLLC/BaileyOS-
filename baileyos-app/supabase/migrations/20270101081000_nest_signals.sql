-- Shared nest telemetry read model.
-- Adds nest_signals only. Does not change source tables, retention, or Queen Ant V3.
-- Do not apply this file to live Supabase from this pull request.
-- Missing tables are skipped so repo-only databases still create the view.
-- 28-day sources are filtered here. Retention is not extended.
-- Direct anon/authenticated access is revoked. The app reads with the service role
-- and then hides steward_only rows from public callers.

create or replace function public.nest_signals_rows()
returns table (
  source text,
  kind text,
  occurred_at timestamptz,
  privacy_class text,
  region_h3 text,
  summary text,
  ref text
)
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  cutoff timestamptz := clock_timestamp() - interval '28 days';
begin
  if to_regclass('public.visit_category_totals') is not null then
    return query
      select
        'visit_category_totals'::text,
        'visit_total'::text,
        clock_timestamp(),
        'public_aggregate'::text,
        null::text,
        ('Visit total ' || v.category || ': ' || v.total::text),
        ('visit_category_totals:' || v.category)
      from public.visit_category_totals v;
  end if;

  if to_regclass('public.visit_events') is not null then
    return query
      select
        'visit_events'::text,
        'visit'::text,
        e.created_at,
        'steward_only'::text,
        null::text,
        ('Visit event ' || e.category),
        ('visit_events:' || e.id::text)
      from public.visit_events e
      where e.created_at >= cutoff;
  end if;

  if to_regclass('public.placed_count') is not null then
    return query
      select
        'placed_count'::text,
        'placement_total'::text,
        clock_timestamp(),
        'public_aggregate'::text,
        null::text,
        ('Placement total: ' || p.total::text),
        'placed_count:1'::text
      from public.placed_count p;
  end if;

  if to_regclass('public.checkin_live_tallies') is not null then
    return query
      select
        'checkin_live_tallies'::text,
        'checkin_total'::text,
        clock_timestamp(),
        'public_aggregate'::text,
        null::text,
        ('Live check-in people: ' || t.people::text),
        'checkin_live_tallies:1'::text
      from public.checkin_live_tallies t;
  end if;

  if to_regclass('public.placements') is not null then
    return query
      select
        'placements'::text,
        'placement'::text,
        p.created_at,
        'steward_only'::text,
        p.h3,
        ('Placement band ' || p.band_km::text || ' km, sector ' || p.sector::text),
        ('placements:' || p.id::text)
      from public.placements p
      where p.created_at >= cutoff;
  end if;

  if to_regclass('public.checkin_archive_tallies') is not null then
    return query
      select
        'checkin_archive_tallies'::text,
        'archive_tally'::text,
        coalesce(c.closed_at, c.closes_at, clock_timestamp()),
        'public_aggregate'::text,
        null::text,
        ('Archive ' || a.cycle_id || ' area ' || a.area_key || ': ' || a.unique_people::text),
        ('checkin_archive_tallies:' || a.cycle_id || ':' || a.area_key)
      from public.checkin_archive_tallies a
      left join public.checkin_archive_cycles c on c.cycle_id = a.cycle_id;
  end if;

  -- Public Canon read totals come only from the existing aggregate function.
  -- The locked canon_reads table is Steward-only.
  if exists (
    select 1
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname = 'canon_reads_book_totals'
  ) then
    return query
      select
        'canon_reads_book_totals'::text,
        'canon_read_count'::text,
        clock_timestamp(),
        'public_aggregate'::text,
        null::text,
        ('Canon reads for ' || t.book || ': ' || t.count::text),
        ('canon_reads_book_totals:' || t.book)
      from public.canon_reads_book_totals() t;
  end if;

  if to_regclass('public.canon_reads') is not null then
    return query
      select
        'canon_reads'::text,
        'canon_read'::text,
        r.created_at,
        'steward_only'::text,
        null::text,
        ('Canon read book ' || r.book::text || ' chapter ' || r.chapter::text),
        ('canon_reads:' || r.id::text)
      from public.canon_reads r;
  end if;

  if to_regclass('public.consensus_tallies') is not null then
    return query
      select
        'consensus_tallies'::text,
        'question_tally'::text,
        clock_timestamp(),
        'public_aggregate'::text,
        null::text,
        ('Question ' || t.question_id || ' option ' || t.option || ': ' || t.count::text),
        ('consensus_tallies:' || t.question_id || ':' || t.option)
      from public.consensus_tallies t;
  end if;

  if to_regclass('public.signal_ark_layers') is not null then
    return query
      select
        'signal_ark_layers'::text,
        'ark_layer'::text,
        l.updated_at,
        'public_aggregate'::text,
        null::text,
        ('Signal Ark layer ' || l.layer_id || ' enabled=' || l.enabled::text || '. ' || l.reveals),
        ('signal_ark_layers:' || l.layer_id)
      from public.signal_ark_layers l;
  end if;

  if to_regclass('public.signal_ark_layer_log') is not null then
    return query
      select
        'signal_ark_layer_log'::text,
        'ark_layer_change'::text,
        g.created_at,
        'steward_only'::text,
        null::text,
        ('Signal Ark layer ' || g.layer_id || ' set enabled=' || g.enabled::text),
        ('signal_ark_layer_log:' || g.id::text)
      from public.signal_ark_layer_log g
      where g.created_at >= cutoff;
  end if;

  if to_regclass('public.ruling_records') is not null then
    return query
      select
        'ruling_records'::text,
        'sealed_record'::text,
        r.created_at,
        'public_aggregate'::text,
        null::text,
        ('Sealed record label ' || r.ruling || '. This nest view does not make a ruling.'),
        ('ruling_records:' || r.record_sha256)
      from public.ruling_records r;
  end if;

  if to_regclass('public.ruling_requests') is not null then
    return query
      select
        'ruling_requests'::text,
        'ruling_request'::text,
        q.created_at,
        'steward_only'::text,
        null::text,
        'Ruling request recorded with a coarsened area. Account id is omitted.',
        ('ruling_requests:' || q.id::text)
      from public.ruling_requests q
      where q.created_at >= cutoff;
  end if;

  if to_regclass('public.landing_stone_handovers') is not null then
    return query
      select
        'landing_stone_handovers'::text,
        'handover'::text,
        h.created_at,
        'steward_only'::text,
        null::text,
        ('Handover v' || h.version::text || ': ' || h.title || '. Next: ' || h.next_action),
        ('landing_stone_handovers:' || h.id::text)
      from public.landing_stone_handovers h
      where h.created_at >= cutoff
        and (h.retain_until is null or h.retain_until >= clock_timestamp());
  end if;

  if to_regclass('public.age_verifications') is not null then
    return query
      select
        'age_verifications'::text,
        'age_yes_no'::text,
        coalesce(a.verified_at, a.created_at),
        'steward_only'::text,
        null::text,
        ('Age verification ' || case when a.verified then 'yes' else 'no' end),
        ('age_verifications:' || a.id::text)
      from public.age_verifications a
      where coalesce(a.verified_at, a.created_at) >= cutoff;
  end if;

  if to_regclass('public.steward_audit') is not null then
    return query
      select
        'steward_audit'::text,
        'steward_act'::text,
        s.created_at,
        'steward_only'::text,
        null::text,
        ('Steward audit ' || s.action),
        ('steward_audit:' || s.id::text)
      from public.steward_audit s
      where s.created_at >= cutoff;
  end if;

  if to_regclass('public.steward_cockpit_acts') is not null then
    return query
      select
        'steward_cockpit_acts'::text,
        'cockpit_act'::text,
        c.created_at,
        'steward_only'::text,
        null::text,
        ('Cockpit act ' || c.act),
        ('steward_cockpit_acts:' || c.id::text)
      from public.steward_cockpit_acts c
      where c.created_at >= cutoff;
  end if;

  if to_regclass('public.feed_snapshots') is not null then
    return query
      select
        'feed_snapshots'::text,
        'stored_feed'::text,
        f.fetched_at,
        'public_aggregate'::text,
        null::text,
        ('Stored feed ' || f.source || ' records ' || f.record_count::text || ' available=' || f.available::text),
        ('feed_snapshots:' || f.id::text)
      from public.feed_snapshots f
      where f.fetched_at >= cutoff;
  end if;

  if to_regclass('public.suite_dm_reports') is not null then
    return query
      select
        'suite_dm_reports'::text,
        'dm_report'::text,
        d.created_at,
        'steward_only'::text,
        null::text,
        'A member report was filed for Steward review. Message text is omitted here.',
        ('suite_dm_reports:' || d.id::text)
      from public.suite_dm_reports d
      where d.created_at >= cutoff;
  end if;

  if to_regclass('public.landing_stone_private_nest_pins') is not null then
    return query
      select
        'landing_stone_private_nest_pins'::text,
        'private_pin'::text,
        n.created_at,
        'steward_only'::text,
        null::text,
        ('Private nest pin from ' || n.source_name),
        ('landing_stone_private_nest_pins:' || n.id::text)
      from public.landing_stone_private_nest_pins n
      where n.created_at >= cutoff;
  end if;
end;
$$;

drop view if exists public.nest_signals;
create view public.nest_signals
with (security_invoker = false)
as
select source, kind, occurred_at, privacy_class, region_h3, summary, ref
from public.nest_signals_rows();

revoke all on function public.nest_signals_rows() from public, anon, authenticated;
revoke all on table public.nest_signals from public, anon, authenticated;
grant execute on function public.nest_signals_rows() to service_role;
grant select on table public.nest_signals to service_role;

comment on view public.nest_signals is
  'Normalized telemetry read model. public_aggregate or steward_only. No new personal data. 28-day sources stay at 28 days.';
