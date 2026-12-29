import { admin } from '../supabaseAdmin';
import {
  PRIVATE_AWAITING,
  PRIVATE_READ_FAILED,
  emptyPrivateSpace,
  itemFromRow,
  livePrivateSpace,
  schemaMissing,
  type PrivateDraft,
  type PrivateSpaceView,
} from './privateSpace';

const COLUMNS = 'id, subject_id, title, body, updated_at';

function db() {
  try {
    return admin();
  } catch {
    return null;
  }
}

async function tableReady(): Promise<'ready' | 'missing' | 'failed'> {
  const client = db();
  if (!client) return 'missing';
  const probe = await client.from('landing_stone_private_items').select('id').limit(1);
  if (probe.error) return schemaMissing(probe.error) ? 'missing' : 'failed';
  return 'ready';
}

/** Members see only their own rows. A missing table returns an empty private space. */
export async function readPrivateSpace(subject: string): Promise<PrivateSpaceView> {
  const ready = await tableReady();
  if (ready === 'missing') return emptyPrivateSpace(false, PRIVATE_AWAITING);
  if (ready === 'failed') return emptyPrivateSpace(false, PRIVATE_READ_FAILED);
  const client = db();
  if (!client) return emptyPrivateSpace(false, PRIVATE_AWAITING);
  const listed = await client
    .from('landing_stone_private_items')
    .select(COLUMNS)
    .eq('subject_id', subject)
    .order('updated_at', { ascending: false });
  if (listed.error) {
    if (schemaMissing(listed.error)) return emptyPrivateSpace(false, PRIVATE_AWAITING);
    return emptyPrivateSpace(false, PRIVATE_READ_FAILED);
  }
  const items = (listed.data ?? [])
    .map(row => itemFromRow(row, subject))
    .filter((row): row is NonNullable<typeof row> => row !== null);
  return livePrivateSpace(items);
}

export async function writePrivateItem(subject: string, fields: PrivateDraft): Promise<
  { ok: true; space: PrivateSpaceView } | { ok: false; status: number; error: string }
> {
  const ready = await tableReady();
  if (ready === 'missing') return { ok: false, status: 409, error: PRIVATE_AWAITING };
  if (ready === 'failed') return { ok: false, status: 500, error: 'The note could not be saved.' };
  const client = db();
  if (!client) return { ok: false, status: 409, error: PRIVATE_AWAITING };
  const inserted = await client
    .from('landing_stone_private_items')
    .insert({
      subject_id: subject,
      title: fields.title,
      body: fields.body,
      updated_at: new Date().toISOString(),
    })
    .select(COLUMNS)
    .maybeSingle();
  if (inserted.error) {
    if (schemaMissing(inserted.error)) return { ok: false, status: 409, error: PRIVATE_AWAITING };
    return { ok: false, status: 500, error: 'The note could not be saved.' };
  }
  if (!inserted.data || !itemFromRow(inserted.data, subject)) {
    return { ok: false, status: 500, error: 'The note could not be saved.' };
  }
  return { ok: true, space: await readPrivateSpace(subject) };
}
