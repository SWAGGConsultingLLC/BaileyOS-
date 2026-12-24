-- Forward migration aligning repository history with live primary Supabase state.
-- Leaves historical 001_init.sql untouched (it declared DEFAULT 90).
-- Preserves live archive_then_purge_placement(), desk_accounts unlink,
-- checkin_archive_cycles salt clear, clock_timestamp(), search_path, and service_role-only execute.
-- Idempotent: live production already matches this definition.

create or replace function public.purge_old_placements(p_days integer default 28)
 returns integer
 language plpgsql
 security definer
 set search_path to 'public', 'extensions'
as $function$
declare
  v_n int := 0;
  r record;
begin
  for r in
    select id from public.placements
     where created_at < clock_timestamp() - make_interval(days => p_days)
  loop
    perform public.archive_then_purge_placement(r.id);
    v_n := v_n + 1;
  end loop;
  update public.desk_accounts set linked_placement_id = null
   where linked_placement_id is not null
     and not exists (select 1 from public.placements p where p.id = linked_placement_id);
  update public.checkin_archive_cycles
     set salt = null,
         closed_at = coalesce(closed_at, clock_timestamp())
   where salt is not null
     and closes_at < clock_timestamp() - interval '1 day';
  return v_n;
end;
$function$;

revoke execute on function public.purge_old_placements(integer) from public, anon, authenticated;
grant execute on function public.purge_old_placements(integer) to service_role;
