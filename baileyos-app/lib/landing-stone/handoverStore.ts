import { admin } from '../supabaseAdmin';
import {
  HANDOVER_AWAITING,
  HANDOVER_PENDING_EMPTY,
  HANDOVER_PENDING_MISSING,
  HANDOVER_READ_FAILED,
  liveHandover,
  pendingHandover,
  schemaMissing,
  type HandoverFields,
  type HandoverView,
} from './handover';

const COLUMNS = 'id, version, title, locked_state, open_decisions, next_action, created_at';

export type HandoverWriteResult =
  | { ok: true; handover: HandoverView }
  | { ok: false; status: number; error: string };

function db() {
  try {
    return admin();
  } catch {
    return null;
  }
}

async function tablesReady(): Promise<'ready' | 'missing' | 'failed'> {
  const client = db();
  if (!client) return 'missing';
  const versions = await client.from('landing_stone_handovers').select('id').limit(1);
  if (versions.error) return schemaMissing(versions.error) ? 'missing' : 'failed';
  const current = await client.from('landing_stone_handover_current').select('singleton').limit(1);
  if (current.error) return schemaMissing(current.error) ? 'missing' : 'failed';
  return 'ready';
}

/** Latest stored handover, or PENDING. A missing table never throws. */
export async function readCurrentHandover(): Promise<HandoverView> {
  const client = db();
  if (!client) return pendingHandover(false, HANDOVER_PENDING_MISSING);
  try {
    const current = await client
      .from('landing_stone_handover_current')
      .select('handover_id, version')
      .eq('singleton', 1)
      .maybeSingle();
    if (current.error) {
      if (schemaMissing(current.error)) return pendingHandover(false, HANDOVER_PENDING_MISSING);
      return pendingHandover(false, HANDOVER_READ_FAILED);
    }
    if (!current.data?.handover_id) {
      const probe = await client.from('landing_stone_handovers').select('id').limit(1);
      if (probe.error) {
        if (schemaMissing(probe.error)) return pendingHandover(false, HANDOVER_PENDING_MISSING);
        return pendingHandover(false, HANDOVER_READ_FAILED);
      }
      return pendingHandover(true, HANDOVER_PENDING_EMPTY);
    }
    const row = await client
      .from('landing_stone_handovers')
      .select(COLUMNS)
      .eq('id', current.data.handover_id)
      .maybeSingle();
    if (row.error) {
      if (schemaMissing(row.error)) return pendingHandover(false, HANDOVER_PENDING_MISSING);
      return pendingHandover(false, HANDOVER_READ_FAILED);
    }
    const live = row.data ? liveHandover(row.data) : null;
    if (!live) return pendingHandover(true, HANDOVER_PENDING_EMPTY);
    return live;
  } catch {
    return pendingHandover(false, HANDOVER_PENDING_MISSING);
  }
}

async function nextVersion(): Promise<number | { error: string; status: number }> {
  const client = db();
  if (!client) return { error: HANDOVER_AWAITING, status: 409 };
  const latest = await client
    .from('landing_stone_handovers')
    .select('version')
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (latest.error) {
    if (schemaMissing(latest.error)) return { error: HANDOVER_AWAITING, status: 409 };
    return { error: 'The handover could not be saved.', status: 500 };
  }
  const version = typeof latest.data?.version === 'number' ? latest.data.version + 1 : 1;
  return version;
}

/** Steward-only insert of a new version. Callers must already pass the grant check. */
export async function writeHandover(fields: HandoverFields): Promise<HandoverWriteResult> {
  const ready = await tablesReady();
  if (ready === 'missing') return { ok: false, status: 409, error: HANDOVER_AWAITING };
  if (ready === 'failed') return { ok: false, status: 500, error: 'The handover could not be saved.' };
  const client = db();
  if (!client) return { ok: false, status: 409, error: HANDOVER_AWAITING };
  const version = await nextVersion();
  if (typeof version !== 'number') return { ok: false, status: version.status, error: version.error };
  const inserted = await client
    .from('landing_stone_handovers')
    .insert({
      version,
      title: fields.title,
      locked_state: fields.lockedState,
      open_decisions: fields.openDecisions,
      next_action: fields.nextAction,
    })
    .select(COLUMNS)
    .maybeSingle();
  if (inserted.error) {
    if (schemaMissing(inserted.error)) return { ok: false, status: 409, error: HANDOVER_AWAITING };
    return { ok: false, status: 500, error: 'The handover could not be saved.' };
  }
  const live = inserted.data ? liveHandover(inserted.data) : null;
  if (!live || typeof inserted.data?.id !== 'number') {
    return { ok: false, status: 500, error: 'The handover could not be saved.' };
  }
  const pointer = await client.from('landing_stone_handover_current').upsert(
    {
      singleton: 1,
      handover_id: inserted.data.id,
      version,
      updated_at: live.updatedAt,
    },
    { onConflict: 'singleton' },
  );
  if (pointer.error) {
    if (schemaMissing(pointer.error)) return { ok: false, status: 409, error: HANDOVER_AWAITING };
    return { ok: false, status: 500, error: 'The handover could not be saved.' };
  }
  return { ok: true, handover: live };
}
