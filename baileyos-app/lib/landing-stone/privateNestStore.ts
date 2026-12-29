import { admin } from '../supabaseAdmin';
import {
  NEST_AWAITING,
  NEST_READ_FAILED,
  emptyPrivateNest,
  livePrivateNest,
  pinCutoffIso,
  pinFromRow,
  placeFromRow,
  schemaMissing,
  type NestPin,
  type NestPlace,
  type PrivateNestView,
} from './privateNest';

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
  const nest = await client.from('landing_stone_private_nests').select('subject_id').limit(1);
  if (nest.error) return schemaMissing(nest.error) ? 'missing' : 'failed';
  const pins = await client.from('landing_stone_private_nest_pins').select('id').limit(1);
  if (pins.error) return schemaMissing(pins.error) ? 'missing' : 'failed';
  return 'ready';
}

async function purgeOldPins(subject: string): Promise<void> {
  const client = db();
  if (!client) return;
  await client
    .from('landing_stone_private_nest_pins')
    .delete()
    .eq('subject_id', subject)
    .lt('created_at', pinCutoffIso());
}

/** Members see only their own nest. A missing table returns an empty nest. */
export async function readPrivateNest(subject: string): Promise<PrivateNestView> {
  const ready = await tablesReady();
  if (ready === 'missing') return emptyPrivateNest(false, NEST_AWAITING);
  if (ready === 'failed') return emptyPrivateNest(false, NEST_READ_FAILED);
  const client = db();
  if (!client) return emptyPrivateNest(false, NEST_AWAITING);
  await purgeOldPins(subject);
  const placeRow = await client
    .from('landing_stone_private_nests')
    .select('subject_id, place_label, lat, lon')
    .eq('subject_id', subject)
    .maybeSingle();
  if (placeRow.error) {
    if (schemaMissing(placeRow.error)) return emptyPrivateNest(false, NEST_AWAITING);
    return emptyPrivateNest(false, NEST_READ_FAILED);
  }
  const pinRows = await client
    .from('landing_stone_private_nest_pins')
    .select('id, subject_id, feed_id, title, source_name, source_url, issued_at')
    .eq('subject_id', subject)
    .order('created_at', { ascending: false });
  if (pinRows.error) {
    if (schemaMissing(pinRows.error)) return emptyPrivateNest(false, NEST_AWAITING);
    return emptyPrivateNest(false, NEST_READ_FAILED);
  }
  const pins = (pinRows.data ?? [])
    .map(row => pinFromRow(row, subject))
    .filter((row): row is NestPin => row !== null);
  return livePrivateNest(placeRow.data ? placeFromRow(placeRow.data, subject) : null, pins);
}

export async function savePrivateNestPlace(subject: string, place: NestPlace): Promise<
  { ok: true; nest: PrivateNestView } | { ok: false; status: number; error: string }
> {
  const ready = await tablesReady();
  if (ready === 'missing') return { ok: false, status: 409, error: NEST_AWAITING };
  if (ready === 'failed') return { ok: false, status: 500, error: 'The place could not be saved.' };
  const client = db();
  if (!client) return { ok: false, status: 409, error: NEST_AWAITING };
  await purgeOldPins(subject);
  const written = await client.from('landing_stone_private_nests').upsert(
    {
      subject_id: subject,
      place_label: place.label,
      lat: place.lat,
      lon: place.lon,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'subject_id' },
  );
  if (written.error) {
    if (schemaMissing(written.error)) return { ok: false, status: 409, error: NEST_AWAITING };
    return { ok: false, status: 500, error: 'The place could not be saved.' };
  }
  return { ok: true, nest: await readPrivateNest(subject) };
}

export async function clearPrivateNestPlace(subject: string): Promise<
  { ok: true; nest: PrivateNestView } | { ok: false; status: number; error: string }
> {
  const ready = await tablesReady();
  if (ready === 'missing') return { ok: false, status: 409, error: NEST_AWAITING };
  if (ready === 'failed') return { ok: false, status: 500, error: 'The place could not be removed.' };
  const client = db();
  if (!client) return { ok: false, status: 409, error: NEST_AWAITING };
  await purgeOldPins(subject);
  const removed = await client.from('landing_stone_private_nests').delete().eq('subject_id', subject);
  if (removed.error) {
    if (schemaMissing(removed.error)) return { ok: false, status: 409, error: NEST_AWAITING };
    return { ok: false, status: 500, error: 'The place could not be removed.' };
  }
  return { ok: true, nest: await readPrivateNest(subject) };
}

export async function pinPrivateNestFeed(subject: string, pin: Omit<NestPin, 'id'>): Promise<
  { ok: true; nest: PrivateNestView } | { ok: false; status: number; error: string }
> {
  const ready = await tablesReady();
  if (ready === 'missing') return { ok: false, status: 409, error: NEST_AWAITING };
  if (ready === 'failed') return { ok: false, status: 500, error: 'The pin could not be saved.' };
  const client = db();
  if (!client) return { ok: false, status: 409, error: NEST_AWAITING };
  await purgeOldPins(subject);
  const written = await client.from('landing_stone_private_nest_pins').insert({
    subject_id: subject,
    feed_id: pin.feedId,
    title: pin.title,
    source_name: pin.sourceName,
    source_url: pin.sourceUrl,
    issued_at: pin.issuedAt,
  });
  if (written.error) {
    if (schemaMissing(written.error)) return { ok: false, status: 409, error: NEST_AWAITING };
    return { ok: false, status: 500, error: 'The pin could not be saved.' };
  }
  return { ok: true, nest: await readPrivateNest(subject) };
}

export async function unpinPrivateNestFeed(subject: string, pinId: number): Promise<
  { ok: true; nest: PrivateNestView } | { ok: false; status: number; error: string }
> {
  const ready = await tablesReady();
  if (ready === 'missing') return { ok: false, status: 409, error: NEST_AWAITING };
  if (ready === 'failed') return { ok: false, status: 500, error: 'The pin could not be removed.' };
  const client = db();
  if (!client) return { ok: false, status: 409, error: NEST_AWAITING };
  await purgeOldPins(subject);
  const removed = await client
    .from('landing_stone_private_nest_pins')
    .delete()
    .eq('subject_id', subject)
    .eq('id', pinId);
  if (removed.error) {
    if (schemaMissing(removed.error)) return { ok: false, status: 409, error: NEST_AWAITING };
    return { ok: false, status: 500, error: 'The pin could not be removed.' };
  }
  return { ok: true, nest: await readPrivateNest(subject) };
}
