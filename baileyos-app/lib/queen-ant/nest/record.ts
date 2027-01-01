import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { admin } from '../../supabaseAdmin';
import { loadLiveNestSignals } from './live';
import { respectRetention } from './retention';
import type { NestSignal, PrivacyClass } from './types';

type Row = Record<string, unknown>;

function asIso(value: unknown, fallback: string): string {
  if (typeof value === 'string' && Number.isFinite(Date.parse(value))) return new Date(value).toISOString();
  return fallback;
}

function signal(partial: NestSignal): NestSignal {
  return partial;
}

async function safeSelect(table: string, columns: string): Promise<Row[]> {
  try {
    const { data, error } = await admin().from(table).select(columns);
    if (error || !Array.isArray(data)) return [];
    return data as unknown as Row[];
  } catch {
    return [];
  }
}

async function loadViewRows(): Promise<NestSignal[] | null> {
  try {
    const { data, error } = await admin().from('nest_signals').select('source, kind, occurred_at, privacy_class, region_h3, summary, ref');
    if (error || !Array.isArray(data)) return null;
    return (data as unknown as Row[]).map((row) => ({
      source: String(row.source ?? ''),
      kind: String(row.kind ?? ''),
      occurred_at: asIso(row.occurred_at, new Date().toISOString()),
      privacy_class: row.privacy_class === 'steward_only' ? 'steward_only' : 'public_aggregate',
      region_h3: typeof row.region_h3 === 'string' ? row.region_h3 : null,
      summary: String(row.summary ?? ''),
      ref: String(row.ref ?? ''),
    }));
  } catch {
    return null;
  }
}

function inquirySignals(nowIso: string): NestSignal[] {
  const file = path.join(process.cwd(), 'data/signal-ark/inquiry-index.json');
  if (!existsSync(file)) return [];
  try {
    const stamped = statSync(file).mtime.toISOString();
    const occurred = Number.isFinite(Date.parse(stamped)) ? stamped : nowIso;
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as {
      hits?: { bookName?: string; chapter?: number; verse?: number; names?: string[]; text?: string }[];
    };
    const hits = Array.isArray(parsed.hits) ? parsed.hits : [];
    const counts = new Map<string, number>();
    for (const hit of hits) {
      for (const name of hit.names || []) counts.set(name, (counts.get(name) || 0) + 1);
    }
    return [...counts.entries()].map(([name, count]) => signal({
      source: 'signal_ark_inquiry',
      kind: 'canon_inquiry',
      occurred_at: occurred,
      privacy_class: 'public_aggregate',
      region_h3: null,
      summary: `Signal Ark inquiry ${name}: ${count} Canon lines in the committed index.`,
      ref: `inquiry-index:${name}`,
    }));
  } catch {
    return [];
  }
}

async function assembleFromTables(now: Date): Promise<NestSignal[]> {
  const nowIso = now.toISOString();
  const rows: NestSignal[] = [];

  for (const row of await safeSelect('visit_category_totals', 'category, total')) {
    rows.push(signal({
      source: 'visit_category_totals',
      kind: 'visit_total',
      occurred_at: nowIso,
      privacy_class: 'public_aggregate',
      region_h3: null,
      summary: `Visit total ${row.category}: ${row.total}`,
      ref: `visit_category_totals:${row.category}`,
    }));
  }

  for (const row of await safeSelect('visit_events', 'id, category, created_at')) {
    rows.push(signal({
      source: 'visit_events',
      kind: 'visit',
      occurred_at: asIso(row.created_at, nowIso),
      privacy_class: 'steward_only',
      region_h3: null,
      summary: `Visit event ${row.category}`,
      ref: `visit_events:${row.id}`,
    }));
  }

  for (const row of await safeSelect('placed_count', 'total')) {
    rows.push(signal({
      source: 'placed_count',
      kind: 'placement_total',
      occurred_at: nowIso,
      privacy_class: 'public_aggregate',
      region_h3: null,
      summary: `Placement total: ${row.total}`,
      ref: 'placed_count:1',
    }));
  }

  for (const row of await safeSelect('checkin_live_tallies', 'people')) {
    rows.push(signal({
      source: 'checkin_live_tallies',
      kind: 'checkin_total',
      occurred_at: nowIso,
      privacy_class: 'public_aggregate',
      region_h3: null,
      summary: `Live check-in people: ${row.people}`,
      ref: 'checkin_live_tallies:1',
    }));
  }

  for (const row of await safeSelect('placements', 'id, band_km, sector, h3, created_at')) {
    rows.push(signal({
      source: 'placements',
      kind: 'placement',
      occurred_at: asIso(row.created_at, nowIso),
      privacy_class: 'steward_only',
      region_h3: typeof row.h3 === 'string' ? row.h3 : null,
      summary: `Placement band ${row.band_km} km, sector ${row.sector}`,
      ref: `placements:${row.id}`,
    }));
  }

  try {
    const totals = await admin().rpc('canon_reads_book_totals');
    if (!totals.error && Array.isArray(totals.data)) {
      for (const row of totals.data as unknown as Row[]) {
        const book = typeof row.book === 'string' ? row.book : '';
        const count = typeof row.count === 'number' ? row.count : Number(row.count);
        if (!book || !Number.isFinite(count)) continue;
        rows.push(signal({
          source: 'canon_reads_book_totals',
          kind: 'canon_read_count',
          occurred_at: nowIso,
          privacy_class: 'public_aggregate',
          region_h3: null,
          summary: `Canon reads for ${book}: ${count}`,
          ref: `canon_reads_book_totals:${book}`,
        }));
      }
    }
  } catch {
    // Public totals stay absent when the aggregate function is not available.
  }

  for (const row of await safeSelect('canon_reads', 'id, book, chapter, created_at')) {
    rows.push(signal({
      source: 'canon_reads',
      kind: 'canon_read',
      occurred_at: asIso(row.created_at, nowIso),
      privacy_class: 'steward_only',
      region_h3: null,
      summary: `Canon read book ${row.book} chapter ${row.chapter}`,
      ref: `canon_reads:${row.id}`,
    }));
  }

  for (const row of await safeSelect('consensus_tallies', 'question_id, option, count')) {
    rows.push(signal({
      source: 'consensus_tallies',
      kind: 'question_tally',
      occurred_at: nowIso,
      privacy_class: 'public_aggregate',
      region_h3: null,
      summary: `Question ${row.question_id} option ${row.option}: ${row.count}`,
      ref: `consensus_tallies:${row.question_id}:${row.option}`,
    }));
  }

  for (const row of await safeSelect('signal_ark_layers', 'layer_id, enabled, reveals, updated_at')) {
    rows.push(signal({
      source: 'signal_ark_layers',
      kind: 'ark_layer',
      occurred_at: asIso(row.updated_at, nowIso),
      privacy_class: 'public_aggregate',
      region_h3: null,
      summary: `Signal Ark layer ${row.layer_id} enabled=${row.enabled}. ${row.reveals}`,
      ref: `signal_ark_layers:${row.layer_id}`,
    }));
  }

  for (const row of await safeSelect('signal_ark_layer_log', 'id, layer_id, enabled, created_at')) {
    rows.push(signal({
      source: 'signal_ark_layer_log',
      kind: 'ark_layer_change',
      occurred_at: asIso(row.created_at, nowIso),
      privacy_class: 'steward_only',
      region_h3: null,
      summary: `Signal Ark layer ${row.layer_id} set enabled=${row.enabled}`,
      ref: `signal_ark_layer_log:${row.id}`,
    }));
  }

  for (const row of await safeSelect('ruling_records', 'record_sha256, ruling, created_at')) {
    rows.push(signal({
      source: 'ruling_records',
      kind: 'sealed_record',
      occurred_at: asIso(row.created_at, nowIso),
      privacy_class: 'public_aggregate',
      region_h3: null,
      summary: `Sealed record label ${row.ruling}. This nest view does not make a ruling.`,
      ref: `ruling_records:${row.record_sha256}`,
    }));
  }

  for (const row of await safeSelect('landing_stone_handovers', 'id, version, title, next_action, created_at, retain_until')) {
    rows.push(signal({
      source: 'landing_stone_handovers',
      kind: 'handover',
      occurred_at: asIso(row.created_at, nowIso),
      privacy_class: 'steward_only',
      region_h3: null,
      summary: `Handover v${row.version}: ${row.title}. Next: ${row.next_action}`,
      ref: `landing_stone_handovers:${row.id}`,
    }));
  }

  for (const row of await safeSelect('age_verifications', 'id, verified, verified_at, created_at')) {
    rows.push(signal({
      source: 'age_verifications',
      kind: 'age_yes_no',
      occurred_at: asIso(row.verified_at ?? row.created_at, nowIso),
      privacy_class: 'steward_only',
      region_h3: null,
      summary: `Age verification ${row.verified ? 'yes' : 'no'}`,
      ref: `age_verifications:${row.id}`,
    }));
  }

  for (const row of await safeSelect('checkin_archive_tallies', 'cycle_id, area_key, unique_people')) {
    rows.push(signal({
      source: 'checkin_archive_tallies',
      kind: 'archive_tally',
      occurred_at: nowIso,
      privacy_class: 'public_aggregate',
      region_h3: null,
      summary: `Archive ${row.cycle_id} area ${row.area_key}: ${row.unique_people}`,
      ref: `checkin_archive_tallies:${row.cycle_id}:${row.area_key}`,
    }));
  }

  for (const row of await safeSelect('feed_snapshots', 'id, source, record_count, available, fetched_at')) {
    rows.push(signal({
      source: 'feed_snapshots',
      kind: 'stored_feed',
      occurred_at: asIso(row.fetched_at, nowIso),
      privacy_class: 'public_aggregate',
      region_h3: null,
      summary: `Stored feed ${row.source} records ${row.record_count} available=${row.available}`,
      ref: `feed_snapshots:${row.id}`,
    }));
  }

  rows.push(...inquirySignals(nowIso));
  return rows;
}

export async function loadStoredNestSignals(now = new Date()): Promise<NestSignal[]> {
  const view = await loadViewRows();
  const stored = view ?? await assembleFromTables(now);
  if (view) stored.push(...inquirySignals(now.toISOString()));
  return respectRetention(stored, now);
}

export async function loadNestSignals(input: {
  now?: Date;
  fetchImpl?: typeof fetch;
  includeLive?: boolean;
} = {}): Promise<NestSignal[]> {
  const now = input.now ?? new Date();
  const stored = await loadStoredNestSignals(now);
  if (input.includeLive === false) return stored;
  const live = await loadLiveNestSignals(input.fetchImpl ?? fetch, now);
  return [...stored, ...live];
}

export function normalizePrivacy(value: unknown): PrivacyClass {
  return value === 'steward_only' ? 'steward_only' : 'public_aggregate';
}
