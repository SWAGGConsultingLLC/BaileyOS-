-- Suite seats for signed-in people. NOT APPLIED. Waiting on the owner's go.
-- A seat is not a Steward grant. This table never writes steward_grants.
-- No name, address, or email is stored. The subject id is the verified suite subject.
-- Server role only. Anon and authenticated have no access.

create table public.suite_seats (
  subject_id uuid primary key,
  status text not null,
  room_path text,
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  constraint suite_seats_status check (status in ('pending', 'approved', 'held', 'vetoed')),
  constraint suite_seats_room check (
    room_path is null
    or (
      char_length(room_path) between 1 and 200
      and room_path like '/%'
      and room_path not like '//%'
    )
  )
);

comment on table public.suite_seats is
  'Pending and decided suite seats by verified subject id. Not a Steward grant. No name, address, or email.';

alter table public.suite_seats enable row level security;
alter table public.suite_seats force row level security;

revoke all on table public.suite_seats from public, anon, authenticated, service_role;
grant select, insert, update on table public.suite_seats to service_role;
