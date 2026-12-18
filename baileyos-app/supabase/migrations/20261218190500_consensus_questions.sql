-- More than one consensus question.
-- Question #001 keeps its id and its prompt. This file does not update the prompt.
-- This file does not update or delete consensus votes.
-- Choice labels on #001 are filled only where they are still empty.
-- Writes stay with the service role. Steward routes check steward_grants by account id before they write.
-- anon and authenticated receive no privileges. Public reads go through server routes and return counts and receipts only.
-- A question row stores no personal data.
-- Votes are the record. This file does not add a timer and does not delete votes.

alter table public.consensus_questions drop constraint if exists consensus_questions_id;

alter table public.consensus_questions
  add column if not exists choice_a text,
  add column if not exists choice_b text,
  add column if not exists choice_c text,
  add column if not exists opens_at timestamptz,
  add column if not exists closes_at timestamptz,
  add column if not exists status text,
  add column if not exists archived boolean not null default false;

alter table public.consensus_questions alter column status set default 'draft';

update public.consensus_questions
set
  choice_a = coalesce(choice_a, 'Outside review required first'),
  choice_b = coalesce(choice_b, 'Steward release with a permanent public log'),
  choice_c = coalesce(choice_c, 'Abstain, record my presence only')
where id = '001'
  and (choice_a is null or choice_b is null or choice_c is null);

update public.consensus_questions
set status = 'closed'
where id = '001'
  and status is null;

update public.consensus_questions
set archived = true
where id = '001'
  and archived is not true;

alter table public.consensus_questions alter column status set not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'consensus_questions_id_format') then
    alter table public.consensus_questions
      add constraint consensus_questions_id_format check (id ~ '^[0-9]{3}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'consensus_questions_status') then
    alter table public.consensus_questions
      add constraint consensus_questions_status check (status in ('draft', 'open', 'closed'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'consensus_questions_window') then
    alter table public.consensus_questions
      add constraint consensus_questions_window check (
        opens_at is null or closes_at is null or closes_at >= opens_at
      );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'consensus_questions_choices') then
    alter table public.consensus_questions
      add constraint consensus_questions_choices check (
        status = 'draft'
        or (
          choice_a is not null and char_length(btrim(choice_a)) > 0
          and choice_b is not null and char_length(btrim(choice_b)) > 0
          and choice_c is not null and char_length(btrim(choice_c)) > 0
        )
      );
  end if;
end $$;

create or replace function public.consensus_questions_guard()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'consensus questions are not deleted';
  end if;

  if old.id = '001' or new.id = '001' then
    if new.id is distinct from old.id
       or new.prompt is distinct from old.prompt
       or (old.choice_a is not null and new.choice_a is distinct from old.choice_a)
       or (old.choice_b is not null and new.choice_b is distinct from old.choice_b)
       or (old.choice_c is not null and new.choice_c is distinct from old.choice_c)
       or (old.status is not null and new.status is distinct from old.status)
       or (old.opens_at is not null and new.opens_at is distinct from old.opens_at)
       or (old.closes_at is not null and new.closes_at is distinct from old.closes_at)
       or (old.archived is true and new.archived is distinct from old.archived)
    then
      raise exception 'question 001 is archived';
    end if;
    return new;
  end if;

  if new.id is distinct from old.id then
    raise exception 'question id cannot change';
  end if;

  if new.prompt is distinct from old.prompt
     or new.choice_a is distinct from old.choice_a
     or new.choice_b is distinct from old.choice_b
     or new.choice_c is distinct from old.choice_c
  then
    if exists (select 1 from public.consensus_votes where question_id = old.id) then
      raise exception 'choices stay fixed once a vote is recorded';
    end if;
  end if;

  if new.status not in ('draft', 'open', 'closed') then
    raise exception 'question status must be draft, open, or closed';
  end if;

  if new.opens_at is not null and new.closes_at is not null and new.closes_at < new.opens_at then
    raise exception 'close time is before open time';
  end if;

  return new;
end;
$$;

drop trigger if exists consensus_questions_guard_update on public.consensus_questions;
create trigger consensus_questions_guard_update
  before update on public.consensus_questions
  for each row execute function public.consensus_questions_guard();

drop trigger if exists consensus_questions_guard_delete on public.consensus_questions;
create trigger consensus_questions_guard_delete
  before delete on public.consensus_questions
  for each row execute function public.consensus_questions_guard();

create table if not exists public.consensus_active (
  singleton integer primary key,
  question_id text not null references public.consensus_questions (id),
  constraint consensus_active_singleton check (singleton = 1)
);

comment on table public.consensus_active is
  'The one question shown on 360 Brewing. An empty table means Question #001. No personal data is stored here.';

create or replace function public.consensus_reject_closed_vote()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
declare
  q_status text;
  q_archived boolean;
  q_closes timestamptz;
  q_opens timestamptz;
begin
  select status, archived, closes_at, opens_at
    into q_status, q_archived, q_closes, q_opens
  from public.consensus_questions
  where id = new.question_id;

  if q_archived is true or q_status is distinct from 'open' then
    raise exception 'question is closed';
  end if;
  if q_opens is not null and now() < q_opens then
    raise exception 'question is closed';
  end if;
  if q_closes is not null and now() >= q_closes then
    raise exception 'question is closed';
  end if;
  return new;
end;
$$;

drop trigger if exists consensus_votes_closed on public.consensus_votes;
create trigger consensus_votes_closed
  before insert on public.consensus_votes
  for each row execute function public.consensus_reject_closed_vote();

alter table public.consensus_questions enable row level security;
alter table public.consensus_questions force row level security;
alter table public.consensus_active enable row level security;
alter table public.consensus_active force row level security;

revoke all on table public.consensus_questions from public, anon, authenticated, service_role;
revoke all on table public.consensus_active from public, anon, authenticated, service_role;
revoke all on function public.consensus_questions_guard() from public, anon, authenticated;
revoke all on function public.consensus_reject_closed_vote() from public, anon, authenticated;

grant select, insert, update on table public.consensus_questions to service_role;
grant select, insert, update on table public.consensus_active to service_role;
