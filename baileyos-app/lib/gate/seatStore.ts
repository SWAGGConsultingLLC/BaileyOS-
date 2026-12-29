import { admin } from '../supabaseAdmin';
import { schemaMissing } from '../landing-stone/handover';
import { readStewardGrant } from '../steward/store';
import { humanNextPath } from './policy';
import {
  SEAT_PENDING,
  isSeatStatus,
  seatAccess,
  statusForAct,
  type SeatAccess,
  type SeatRow,
  type SeatStatus,
  type StewardSeatAct,
} from './seat';

function db() {
  try {
    return admin();
  } catch {
    return null;
  }
}

function rowOf(data: { subject_id?: unknown; status?: unknown; room_path?: unknown } | null): SeatRow | null {
  if (!data || typeof data.subject_id !== 'string' || !isSeatStatus(data.status)) return null;
  return {
    subjectId: data.subject_id,
    status: data.status,
    roomPath: typeof data.room_path === 'string' ? data.room_path : null,
  };
}

async function readSeatRow(subject: string): Promise<{ ready: boolean; seat: SeatRow | null }> {
  const client = db();
  if (!client) return { ready: false, seat: null };
  const result = await client
    .from('suite_seats')
    .select('subject_id, status, room_path')
    .eq('subject_id', subject)
    .maybeSingle();
  if (result.error) {
    if (schemaMissing(result.error)) return { ready: false, seat: null };
    throw new Error('seat read failed');
  }
  return { ready: true, seat: rowOf(result.data) };
}

/** Missing table keeps today's signed-in room access until the owner applies the migration. */
export async function readSeatAccess(subject: string): Promise<SeatAccess> {
  try {
    const grant = await readStewardGrant(subject).catch(() => null);
    const row = await readSeatRow(subject);
    return seatAccess({ ready: row.ready, subject, grant, seat: row.seat });
  } catch {
    return { ready: false, seated: true, steward: false, status: null };
  }
}

export async function askForSeat(subject: string, roomPath: string | null): Promise<
  { ok: true; status: SeatStatus } | { ok: false; status: number; error: string }
> {
  const access = await readSeatAccess(subject);
  if (access.seated) return { ok: true, status: access.status ?? 'approved' };
  if (!access.ready) return { ok: false, status: 409, error: 'Seat requests are not open yet.' };
  const client = db();
  if (!client) return { ok: false, status: 409, error: 'Seat requests are not open yet.' };
  const room = humanNextPath(roomPath);
  const written = await client.from('suite_seats').upsert(
    {
      subject_id: subject,
      status: SEAT_PENDING,
      room_path: room,
      requested_at: new Date().toISOString(),
      decided_at: null,
    },
    { onConflict: 'subject_id' },
  );
  if (written.error) {
    if (schemaMissing(written.error)) return { ok: false, status: 409, error: 'Seat requests are not open yet.' };
    return { ok: false, status: 500, error: 'The request could not be saved.' };
  }
  return { ok: true, status: SEAT_PENDING };
}

export async function listPendingSeats(): Promise<SeatRow[]> {
  const client = db();
  if (!client) return [];
  const result = await client
    .from('suite_seats')
    .select('subject_id, status, room_path')
    .eq('status', SEAT_PENDING)
    .order('requested_at', { ascending: true });
  if (result.error) {
    if (schemaMissing(result.error)) return [];
    throw new Error('seat list failed');
  }
  return (result.data ?? []).map(row => rowOf(row)).filter((row): row is SeatRow => row !== null);
}

export async function reviewSeat(subjectId: string, act: StewardSeatAct): Promise<
  { ok: true; status: SeatStatus } | { ok: false; status: number; error: string }
> {
  const client = db();
  if (!client) return { ok: false, status: 409, error: 'Seat requests are not open yet.' };
  const next = statusForAct(act);
  const written = await client
    .from('suite_seats')
    .update({ status: next, decided_at: new Date().toISOString() })
    .eq('subject_id', subjectId)
    .select('subject_id, status, room_path')
    .maybeSingle();
  if (written.error) {
    if (schemaMissing(written.error)) return { ok: false, status: 409, error: 'Seat requests are not open yet.' };
    return { ok: false, status: 500, error: 'The request could not be saved.' };
  }
  if (!written.data) return { ok: false, status: 404, error: 'That request is not waiting.' };
  return { ok: true, status: next };
}
