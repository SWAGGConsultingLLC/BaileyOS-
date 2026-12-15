-- Signal Ark depth layers.
-- NOT APPLIED. Waiting on approval. The app does not run this file.
-- No name, address, or subject is stored. The log keeps rows for 28 days.

create table public.signal_ark_layers (
  layer_id text primary key,
  enabled boolean not null default true,
  reveals text not null,
  updated_at timestamptz not null default now(),
  constraint signal_ark_layers_id check (layer_id in ('surface', 'opened', 'canon', 'tied')),
  constraint signal_ark_layers_reveals check (char_length(reveals) between 1 and 240)
);

create table public.signal_ark_layer_log (
  id bigint generated always as identity primary key,
  layer_id text not null,
  enabled boolean not null,
  created_at timestamptz not null default now(),
  constraint signal_ark_layer_log_id check (layer_id in ('surface', 'opened', 'canon', 'tied'))
);

comment on table public.signal_ark_layer_log is
  'Layer on/off changes only. No name, address, or subject. Rows older than 28 days are removed.';

alter table public.signal_ark_layers enable row level security;
alter table public.signal_ark_layers force row level security;
alter table public.signal_ark_layer_log enable row level security;
alter table public.signal_ark_layer_log force row level security;

revoke all on table public.signal_ark_layers from public, anon, authenticated;
revoke all on table public.signal_ark_layer_log from public, anon, authenticated;

grant select, insert, update on table public.signal_ark_layers to service_role;
grant select, insert, delete on table public.signal_ark_layer_log to service_role;

insert into public.signal_ark_layers (layer_id, enabled, reveals) values
  ('surface', true, 'The four Inhabitation inquiries by name, and whether their own canon book has a text.'),
  ('opened', true, 'How many canon lines name each inquiry, and which books those lines are in.'),
  ('canon', true, 'Up to two canon lines for each inquiry, with the real total beside them.'),
  ('tied', true, 'Books where more than one inquiry is named, and any line that names two.');
