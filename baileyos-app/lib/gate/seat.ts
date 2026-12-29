import { isActiveSteward, type StewardGrant } from '../steward/decide';

export const SEAT_PENDING = 'pending';
export const SEAT_APPROVED = 'approved';
export const SEAT_HELD = 'held';
export const SEAT_VETOED = 'vetoed';

export type SeatStatus = typeof SEAT_PENDING | typeof SEAT_APPROVED | typeof SEAT_HELD | typeof SEAT_VETOED;
export type StewardSeatAct = 'approve' | 'hold' | 'veto';

export type SeatRow = {
  subjectId: string;
  status: SeatStatus;
  roomPath: string | null;
};

export type SeatAccess = {
  ready: boolean;
  seated: boolean;
  steward: boolean;
  status: SeatStatus | null;
};

const SUBJECT = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isSeatStatus(value: unknown): value is SeatStatus {
  return value === SEAT_PENDING || value === SEAT_APPROVED || value === SEAT_HELD || value === SEAT_VETOED;
}

export function isStewardSeatAct(value: unknown): value is StewardSeatAct {
  return value === 'approve' || value === 'hold' || value === 'veto';
}

export function statusForAct(act: StewardSeatAct): SeatStatus {
  if (act === 'approve') return SEAT_APPROVED;
  if (act === 'hold') return SEAT_HELD;
  return SEAT_VETOED;
}

/** A seat never grants Steward. Steward may enter because of the existing grant. */
export function seatAccess(input: {
  ready: boolean;
  subject: string;
  grant: StewardGrant | null;
  seat: SeatRow | null;
}): SeatAccess {
  const steward = isActiveSteward(input.subject, input.grant);
  if (!input.ready) {
    return { ready: false, seated: true, steward, status: input.seat?.status ?? null };
  }
  if (steward) return { ready: true, seated: true, steward: true, status: input.seat?.status ?? null };
  const seated = input.seat?.status === SEAT_APPROVED && input.seat.subjectId === input.subject;
  return { ready: true, seated, steward: false, status: input.seat?.status ?? null };
}

export function decideSeatAsk(input: { signedIn: boolean; access: SeatAccess }): {
  ok: boolean;
  status: number;
  error?: string;
  already?: boolean;
} {
  if (!input.signedIn) return { ok: false, status: 401, error: 'Sign-in required.' };
  if (input.access.seated) return { ok: true, status: 200, already: true };
  if (!input.access.ready) return { ok: false, status: 409, error: 'Seat requests are not open yet.' };
  return { ok: true, status: 200 };
}

export function decideSeatReview(input: {
  signedIn: boolean;
  steward: boolean;
  subjectId: unknown;
  act: unknown;
}): { ok: true; subjectId: string; act: StewardSeatAct } | { ok: false; status: number; error: string } {
  if (!input.signedIn) return { ok: false, status: 401, error: 'Sign-in required.' };
  if (!input.steward) return { ok: false, status: 403, error: 'Steward only' };
  if (typeof input.subjectId !== 'string' || !SUBJECT.test(input.subjectId)) {
    return { ok: false, status: 400, error: 'Send the request to review.' };
  }
  if (!isStewardSeatAct(input.act)) return { ok: false, status: 400, error: 'Choose Approve, Hold, or Veto.' };
  return { ok: true, subjectId: input.subjectId, act: input.act };
}
