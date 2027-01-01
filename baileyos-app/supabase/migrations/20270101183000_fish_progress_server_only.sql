-- Signal Fish scores and badges are written only by the server.
-- Not applied live by this change. The owner applies it with the merge.
-- Do not apply this file from the app.
-- Existing public.living_archive_progress rows stay. Do not delete or rewrite them.
-- Direct INSERT and UPDATE for role authenticated are removed.
-- SELECT of the player's own row stays. Writes go through the service role.
-- The four original badge ids stay valid for the two existing rows.
-- Intelligence badge ids may be added later by verified server writes.

alter table public.living_archive_progress
  drop constraint if exists living_archive_progress_score;
alter table public.living_archive_progress
  drop constraint if exists living_archive_progress_best_round;
alter table public.living_archive_progress
  drop constraint if exists living_archive_progress_badges;
alter table public.living_archive_progress
  drop constraint if exists living_archive_progress_score_round;
alter table public.living_archive_progress
  drop constraint if exists living_archive_progress_badges_match_round;

alter table public.living_archive_progress
  add constraint living_archive_progress_score
  check (score >= 0 and score <= 1000000);

alter table public.living_archive_progress
  add constraint living_archive_progress_best_round
  check (best_round >= 0 and best_round <= 200);

alter table public.living_archive_progress
  add constraint living_archive_progress_score_round
  check (
    (best_round = 0 and score = 0)
    or (best_round > 0 and score >= best_round * 10)
  );

alter table public.living_archive_progress
  add constraint living_archive_progress_badges
  check (
    badges <@ array[
      'first_sync',
      'orbit_keeper',
      'archive_pulse',
      'gold_gear',
      'steady_hands',
      'swift_recall',
      'purple_current',
      'long_current',
      'deep_recall',
      'zero_drift',
      'comeback',
      'fast_current',
      'deep_water',
      'steady_orbit',
      'first_light'
    ]::text[]
  );

alter table public.living_archive_progress
  add constraint living_archive_progress_badges_match_round
  check (
    ((best_round >= 3) = ('first_sync' = any (badges)))
    and ((best_round >= 5) = ('orbit_keeper' = any (badges)))
    and ((best_round >= 8) = ('archive_pulse' = any (badges)))
    and ((best_round >= 12) = ('gold_gear' = any (badges)))
  );

drop policy if exists living_archive_progress_insert_own on public.living_archive_progress;
drop policy if exists living_archive_progress_update_own on public.living_archive_progress;

revoke insert, update, delete on table public.living_archive_progress from public, anon, authenticated;
grant select on table public.living_archive_progress to authenticated;
grant select, insert, update, delete on table public.living_archive_progress to service_role;

-- One server-issued Signal Fish game for a signed-in player.
-- The sequence is stored here. The client reports taps. The server scores.

create table if not exists public.living_archive_game_sessions (
  id uuid primary key,
  subject_id uuid not null,
  status text not null default 'active',
  sequence integer[] not null,
  badges text[] not null default '{}',
  expected_round integer not null default 1,
  issued_at timestamptz not null default now(),
  started_at timestamptz not null default now(),
  session_score integer not null default 0,
  start_best_round integer not null default 0,
  updated_at timestamptz not null default now(),
  constraint living_archive_game_sessions_status
    check (status in ('active', 'failed', 'expired', 'closed')),
  constraint living_archive_game_sessions_round
    check (expected_round >= 1 and expected_round <= 201),
  constraint living_archive_game_sessions_score
    check (session_score >= 0 and session_score <= 1000000),
  constraint living_archive_game_sessions_sequence
    check (
      cardinality(sequence) >= 1
      and cardinality(sequence) <= 200
      and sequence <@ array[0, 1, 2, 3]
    ),
  constraint living_archive_game_sessions_badges
    check (
      badges <@ array[
        'first_sync',
        'orbit_keeper',
        'archive_pulse',
        'gold_gear',
        'steady_hands',
        'swift_recall',
        'purple_current',
        'long_current',
        'deep_recall',
        'zero_drift',
        'comeback',
        'fast_current',
        'deep_water',
        'steady_orbit',
        'first_light'
      ]::text[]
    )
);

comment on table public.living_archive_game_sessions is
  'Server-issued Signal Fish games. Sequence, round, and session score only. No device or token.';

create index if not exists living_archive_game_sessions_subject_idx
  on public.living_archive_game_sessions (subject_id, status);

alter table public.living_archive_game_sessions enable row level security;
alter table public.living_archive_game_sessions force row level security;

revoke all on table public.living_archive_game_sessions from public, anon, authenticated;
grant select, insert, update, delete on table public.living_archive_game_sessions to service_role;

-- Rejected Signal Fish save attempts. Evidence only. No automatic bans.
-- No IP, cookie, user agent, device, or token.

create table if not exists public.living_archive_game_rejects (
  id bigint generated always as identity primary key,
  subject_id uuid,
  session_id uuid,
  reason text not null,
  round integer,
  created_at timestamptz not null default now(),
  constraint living_archive_game_rejects_reason
    check (reason in (
      'fake_score',
      'replay',
      'mismatch',
      'too_fast',
      'too_slow',
      'expired',
      'wrong_round',
      'unknown_session',
      'not_owner',
      'invalid_taps',
      'closed_session',
      'direct_write'
    )),
  constraint living_archive_game_rejects_round
    check (round is null or (round >= 0 and round <= 200))
);

comment on table public.living_archive_game_rejects is
  'Rejected Signal Fish score attempts. Reason and time only. Rows stay. No automatic bans.';

alter table public.living_archive_game_rejects enable row level security;
alter table public.living_archive_game_rejects force row level security;

revoke all on table public.living_archive_game_rejects from public, anon, authenticated;
grant select, insert on table public.living_archive_game_rejects to service_role;
