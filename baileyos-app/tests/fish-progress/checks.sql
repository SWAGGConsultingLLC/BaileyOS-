\set ON_ERROR_STOP on

do $$
declare n int;
declare score_a int;
declare round_a int;
declare score_b int;
declare round_b int;
begin
  select count(*) into n from public.living_archive_progress;
  if n <> 2 then raise exception 'existing rows were not kept, saw %', n; end if;
  select score, best_round into score_a, round_a
    from public.living_archive_progress
   where subject_id = '11111111-1111-1111-1111-111111111111';
  select score, best_round into score_b, round_b
    from public.living_archive_progress
   where subject_id = '22222222-2222-2222-2222-222222222222';
  if score_a <> 160 or round_a <> 4 then raise exception 'first evidence row changed'; end if;
  if score_b <> 960 or round_b <> 6 then raise exception 'second evidence row changed'; end if;
end $$;

do $$
declare n int;
begin
  select count(*) into n from information_schema.role_table_grants
   where table_schema = 'public' and table_name = 'living_archive_progress'
     and grantee = 'authenticated' and privilege_type in ('INSERT', 'UPDATE', 'DELETE');
  if n <> 0 then raise exception 'authenticated still has write grants'; end if;
  select count(*) into n from pg_policy
   where polrelid = 'public.living_archive_progress'::regclass
     and polname in ('living_archive_progress_insert_own', 'living_archive_progress_update_own');
  if n <> 0 then raise exception 'write policies are still present'; end if;
end $$;

do $$
begin
  insert into public.living_archive_progress (subject_id, score, best_round, badges)
  values ('33333333-3333-3333-3333-333333333333', 1000001, 3, array['first_sync']);
  raise exception 'score above the app cap was stored';
exception when check_violation then null;
end $$;

do $$
begin
  insert into public.living_archive_progress (subject_id, score, best_round, badges)
  values ('33333333-3333-3333-3333-333333333333', 120, 201, array['first_sync', 'orbit_keeper', 'archive_pulse', 'gold_gear']);
  raise exception 'round above the app cap was stored';
exception when check_violation then null;
end $$;

do $$
begin
  insert into public.living_archive_progress (subject_id, score, best_round, badges)
  values ('33333333-3333-3333-3333-333333333333', 10, 5, array['first_sync']);
  raise exception 'score below round times 10 was stored';
exception when check_violation then null;
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);

do $$
declare n int;
begin
  select count(*) into n from public.living_archive_progress;
  if n <> 1 then raise exception 'owner should see 1 row, saw %', n; end if;
end $$;

do $$
begin
  insert into public.living_archive_progress (subject_id, score, best_round, badges)
  values ('11111111-1111-1111-1111-111111111111', 999999, 12, array['first_sync', 'orbit_keeper', 'archive_pulse', 'gold_gear']);
  raise exception 'authenticated insert was allowed';
exception when insufficient_privilege then null;
end $$;

do $$
begin
  update public.living_archive_progress
     set score = 999999, best_round = 12, badges = array['first_sync', 'orbit_keeper', 'archive_pulse', 'gold_gear']
   where subject_id = '11111111-1111-1111-1111-111111111111';
  raise exception 'authenticated update was allowed';
exception when insufficient_privilege then null;
end $$;

reset role;
set role service_role;

insert into public.living_archive_progress (subject_id, score, best_round, badges)
values ('33333333-3333-3333-3333-333333333333', 80, 6, array['first_sync', 'orbit_keeper', 'steady_hands']);

insert into public.living_archive_game_rejects (subject_id, reason, round)
values ('11111111-1111-1111-1111-111111111111', 'fake_score', 12);

do $$
declare n int;
begin
  select count(*) into n from public.living_archive_game_rejects where reason = 'fake_score';
  if n <> 1 then raise exception 'reject evidence was not kept'; end if;
  select count(*) into n from information_schema.role_table_grants
   where table_schema = 'public' and table_name = 'living_archive_game_rejects'
     and grantee = 'service_role' and privilege_type in ('UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER');
  if n <> 0 then raise exception 'service_role still has reject write grants besides insert'; end if;
  select count(*) into n from information_schema.role_table_grants
   where table_schema = 'public' and table_name = 'living_archive_game_rejects'
     and grantee = 'service_role' and privilege_type in ('SELECT', 'INSERT');
  if n <> 2 then raise exception 'service_role lost reject select or insert'; end if;
end $$;

do $$
begin
  update public.living_archive_game_rejects set reason = 'replay' where reason = 'fake_score';
  raise exception 'service_role update of reject evidence was allowed';
exception when insufficient_privilege then null;
end $$;

do $$
begin
  delete from public.living_archive_game_rejects where reason = 'fake_score';
  raise exception 'service_role delete of reject evidence was allowed';
exception when insufficient_privilege then null;
end $$;
