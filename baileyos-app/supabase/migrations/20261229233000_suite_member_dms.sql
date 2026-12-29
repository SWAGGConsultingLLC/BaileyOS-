-- Member cards and private member messages for the BaileyOS suite.
-- NOT APPLIED. Waiting on the owner's go. The app does not run this file.
-- Identity is the verified LinkedIn suite subject. This flow never grants Steward.
-- A member card is hidden until that member chooses to be visible.
-- Only the two people in a conversation can read its messages.
-- The Steward does not read member messages. A report shares only the one reported message.
-- Messages older than 28 days are removed on read or write. No cron is added.
-- No name from email, and no age row, is stored here.

create table public.suite_member_cards (
  subject_id uuid primary key,
  display_name text not null,
  profile_url text,
  visible boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint suite_member_cards_name check (
    char_length(btrim(display_name)) between 1 and 80
    and display_name = btrim(display_name)
    and display_name !~ '[[:cntrl:]]'
  ),
  constraint suite_member_cards_profile check (
    profile_url is null
    or (
      profile_url like 'https://www.linkedin.com/in/%'
      or profile_url like 'https://linkedin.com/in/%'
    )
  )
);

comment on table public.suite_member_cards is
  'Member card for one verified suite subject. Hidden until the member chooses to be visible. Not a Steward grant.';

create table public.suite_dm_messages (
  id bigint generated always as identity primary key,
  sender_id uuid not null,
  recipient_id uuid not null,
  body text not null,
  created_at timestamptz not null default now(),
  constraint suite_dm_messages_pair check (sender_id <> recipient_id),
  constraint suite_dm_messages_body check (
    char_length(btrim(body)) between 1 and 1000
    and body = btrim(body)
  )
);

create index suite_dm_messages_sender_created
  on public.suite_dm_messages (sender_id, created_at desc);
create index suite_dm_messages_recipient_created
  on public.suite_dm_messages (recipient_id, created_at desc);
create index suite_dm_messages_created
  on public.suite_dm_messages (created_at);

comment on table public.suite_dm_messages is
  'Private text between two verified suite subjects. Readable only by those two people.';

create table public.suite_dm_blocks (
  blocker_id uuid not null,
  blocked_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint suite_dm_blocks_pair check (blocker_id <> blocked_id)
);

comment on table public.suite_dm_blocks is
  'A member blocked another member. The blocked person cannot send a new message to the blocker.';

create table public.suite_dm_reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null,
  message_id bigint not null,
  sender_id uuid not null,
  recipient_id uuid not null,
  body text not null,
  created_at timestamptz not null default now(),
  constraint suite_dm_reports_body check (
    char_length(btrim(body)) between 1 and 1000
    and body = btrim(body)
  )
);

create index suite_dm_reports_created
  on public.suite_dm_reports (created_at desc);

comment on table public.suite_dm_reports is
  'One reported message shared with the Steward. Other messages in the conversation stay private.';

alter table public.suite_member_cards enable row level security;
alter table public.suite_member_cards force row level security;
alter table public.suite_dm_messages enable row level security;
alter table public.suite_dm_messages force row level security;
alter table public.suite_dm_blocks enable row level security;
alter table public.suite_dm_blocks force row level security;
alter table public.suite_dm_reports enable row level security;
alter table public.suite_dm_reports force row level security;

revoke all on table public.suite_member_cards from public, anon, authenticated, service_role;
revoke all on table public.suite_dm_messages from public, anon, authenticated, service_role;
revoke all on table public.suite_dm_blocks from public, anon, authenticated, service_role;
revoke all on table public.suite_dm_reports from public, anon, authenticated, service_role;

grant select, insert, update on table public.suite_member_cards to authenticated, service_role;
grant select, insert, delete on table public.suite_dm_messages to authenticated, service_role;
grant select, insert, delete on table public.suite_dm_blocks to authenticated, service_role;
grant select, insert, delete on table public.suite_dm_reports to service_role;
grant insert on table public.suite_dm_reports to authenticated;

create policy suite_member_cards_select
  on public.suite_member_cards
  for select
  to authenticated
  using (visible = true or subject_id = auth.uid());

create policy suite_member_cards_insert_own
  on public.suite_member_cards
  for insert
  to authenticated
  with check (subject_id = auth.uid());

create policy suite_member_cards_update_own
  on public.suite_member_cards
  for update
  to authenticated
  using (subject_id = auth.uid())
  with check (subject_id = auth.uid());

create policy suite_dm_messages_select_participants
  on public.suite_dm_messages
  for select
  to authenticated
  using (sender_id = auth.uid() or recipient_id = auth.uid());

create policy suite_dm_messages_insert_sender
  on public.suite_dm_messages
  for insert
  to authenticated
  with check (sender_id = auth.uid() and recipient_id <> auth.uid());

create policy suite_dm_messages_delete_participants
  on public.suite_dm_messages
  for delete
  to authenticated
  using (sender_id = auth.uid() or recipient_id = auth.uid());

create policy suite_dm_blocks_select_own
  on public.suite_dm_blocks
  for select
  to authenticated
  using (blocker_id = auth.uid());

create policy suite_dm_blocks_insert_own
  on public.suite_dm_blocks
  for insert
  to authenticated
  with check (blocker_id = auth.uid() and blocked_id <> auth.uid());

create policy suite_dm_blocks_delete_own
  on public.suite_dm_blocks
  for delete
  to authenticated
  using (blocker_id = auth.uid());

create policy suite_dm_reports_insert_participant
  on public.suite_dm_reports
  for insert
  to authenticated
  with check (
    reporter_id = auth.uid()
    and exists (
      select 1
      from public.suite_dm_messages m
      where m.id = message_id
        and (m.sender_id = auth.uid() or m.recipient_id = auth.uid())
        and m.sender_id = suite_dm_reports.sender_id
        and m.recipient_id = suite_dm_reports.recipient_id
        and m.body = suite_dm_reports.body
    )
  );
