/** Documented telemetry sources. Used by the nest page notes and tests. */

export type InventoryRow = {
  source: string;
  lives: string;
  fields: string;
  privacy: string;
  retention: string;
};

export const TELEMETRY_INVENTORY: InventoryRow[] = [
  {
    source: 'visit_events',
    lives: 'Live Supabase table. Not in repo migrations.',
    fields: 'id, category (logged_out_visitor | logged_in | blocked), created_at',
    privacy: 'Categorical event rows are steward_only. No name, address, or device id.',
    retention: 'purge_old_visit_events default 28 days. Totals stay in visit_category_totals.',
  },
  {
    source: 'visit_category_totals',
    lives: 'Live Supabase table. Not in repo migrations.',
    fields: 'category, total',
    privacy: 'public_aggregate',
    retention: 'Running totals. Not purged with the 28-day event rows.',
  },
  {
    source: 'age gate events',
    lives: 'PR 107 stores categorical visit counts: gate_shown, gate_yes, gate_no, backed_out. Device cache and Witness Log still stay on the phone.',
    fields: 'visit_category_totals and visit_events categories only. No IP, cookie, user agent, device, or token.',
    privacy: 'Totals public_aggregate. Event rows steward_only.',
    retention: 'Event rows 28 days. Running totals stay.',
  },
  {
    source: 'age_verifications',
    lives: 'Live Supabase table. 0 rows at inventory time.',
    fields: 'id, verified, verified_at, source, created_at',
    privacy: 'steward_only yes/no. No name.',
    retention: 'No purge function found. Nest read keeps 28 days only.',
  },
  {
    source: 'placements / placed_count / check-in archive',
    lives: 'Repo migrations and live Supabase.',
    fields: 'band_km, sector, placed_hour, h3. Totals and archive area tallies. phone_key and subject_id stay out of nest_signals.',
    privacy: 'Totals public_aggregate. Hex rows steward_only.',
    retention: '28 days for placement rows. Totals stay.',
  },
  {
    source: 'canon_reads',
    lives: 'Live Supabase. SELECT is Steward-only after the lock migration. Public totals come from canon_reads_book_totals().',
    fields: 'Locked table: book, chapter, part, created_at. Public function: book name and count only.',
    privacy: 'Locked table rows are steward_only. Public callers may see only canon_reads_book_totals.',
    retention: 'Rows are kept. No 28-day purge on this table.',
  },
  {
    source: 'Signal Ark inquiries and depth',
    lives: 'data/signal-ark/inquiry-index.json plus signal_ark_layers and signal_ark_layer_log.',
    fields: 'Canon name hits. Layer on/off. Log has layer_id, enabled, created_at.',
    privacy: 'Inquiry hits and layer state public_aggregate. Layer log steward_only.',
    retention: 'Layer log 28 days.',
  },
  {
    source: 'Data Nest live feeds',
    lives: 'lib/data-nest/liveFeeds.ts. USGS, NWS, CDOT. EONET is fetched by the nest module at read time.',
    fields: 'LiveItem title, summary, issuedAt, coarsened place.',
    privacy: 'public_aggregate. Not stored unless already in feed_snapshots.',
    retention: 'Fetched at read time. feed_snapshots purge default 28 days.',
  },
  {
    source: 'moon check-ins',
    lives: 'Signed cookie only. No table.',
    fields: 'Day mask on the visitor device.',
    privacy: 'Count-only if a count existed. None is stored, so nest_signals has no moon rows.',
    retention: 'Cookie lifetime of the moon cycle.',
  },
  {
    source: 'drone continuity',
    lives: 'lib/drone/continuity.ts. Browser only.',
    fields: 'online | degraded | dark. Flight telemetry is not configured.',
    privacy: 'On-device. Not stored.',
    retention: 'Local cache 28 days.',
  },
  {
    source: 'oracle / AI advisory',
    lives: 'POST /api/oracle. Concurrent work may edit this route. Nest does not store replies.',
    fields: 'reply, provider, model. Not written to a table.',
    privacy: 'Not in nest_signals.',
    retention: 'None stored.',
  },
  {
    source: 'Landing Stone / Witness Log',
    lives: 'landing_stone_handovers, local Witness Log, ruling_records.',
    fields: 'Handover title, locked_state, open_decisions, next_action. Ruling label and hash. Witness entries stay on device.',
    privacy: 'Handover steward_only. Ruling records public_aggregate labels.',
    retention: 'Handover retain_until 28 days. Witness Log 28 days on device. Ruling records append-only.',
  },
  {
    source: 'consensus tallies',
    lives: 'consensus_questions, consensus_tallies.',
    fields: 'question id, prompt, option counts. Votes with subject_id stay out.',
    privacy: 'public_aggregate',
    retention: 'Question close rules. Tallies stay.',
  },
  {
    source: 'Queen Ant V3',
    lives: 'api/_consensus.py and ruling code. Read-only for this work.',
    fields: 'Not queried for a ruling.',
    privacy: 'WITHHELD pending D18.',
    retention: 'Unchanged.',
  },
];
