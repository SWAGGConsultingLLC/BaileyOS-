-- Private Signal Ark beneficiary records.
-- The browser never reads this table. The dashboard API checks the steward grant first.
-- anon and authenticated have no grants. service_role is the only reader and writer.

create table public.ark_beneficiaries (
  id bigint generated always as identity primary key,
  name text not null,
  state text not null default 'blue',
  archetype text not null default 'Seeker',
  custom text not null default '',
  notes text not null default '',
  profile jsonb not null default '{}'::jsonb,
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ark_beneficiaries_name check (char_length(btrim(name)) between 1 and 200),
  constraint ark_beneficiaries_state check (state in ('blue', 'teal', 'purple', 'green')),
  constraint ark_beneficiaries_archetype check (char_length(archetype) <= 100),
  constraint ark_beneficiaries_custom check (char_length(custom) <= 500),
  constraint ark_beneficiaries_notes check (char_length(notes) <= 5000)
);

comment on table public.ark_beneficiaries is
  'Private beneficiary records for the Signal Ark steward dashboard. No public read.';

alter table public.ark_beneficiaries enable row level security;
alter table public.ark_beneficiaries force row level security;

revoke all on table public.ark_beneficiaries from public, anon, authenticated;
grant select, insert, update, delete on table public.ark_beneficiaries to service_role;
