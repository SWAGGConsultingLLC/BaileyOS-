import { stewardDepthAccess } from './access';
import type { StewardGrant } from '../steward/decide';

export const BENE_TABLE = 'ark_beneficiaries';
export const DASHBOARD_MIGRATION = '20270101110000_ark_beneficiaries.sql';
export const DASHBOARD_NOT_CONNECTED =
  'Beneficiary records are not connected yet. Nothing was saved.';
export const NOT_STEWARD_FALLBACK = 'Signed in, but this account is not a steward';

const VALID_STATES = ['blue', 'teal', 'purple', 'green'] as const;
export type BeneState = (typeof VALID_STATES)[number];

export type BeneHistory = { state: BeneState; note: string; time: string };

export type BeneRecord = {
  id: number;
  name: string;
  state: BeneState;
  archetype: string;
  custom: string;
  notes: string;
  profile: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  history: BeneHistory[];
};

export type BeneWrite = Omit<BeneRecord, 'id' | 'created_at' | 'updated_at'>;

export type DashboardAccess =
  | { kind: 'signed-out' }
  | { kind: 'not-steward' }
  | { kind: 'steward' };

/** Steward grant stays on the server. A display name is not an input. */
export function dashboardAccess(subject: string | null, grant: StewardGrant | null): DashboardAccess {
  if (!subject) return { kind: 'signed-out' };
  return stewardDepthAccess(subject, grant).ok ? { kind: 'steward' } : { kind: 'not-steward' };
}

export function notStewardMessage(name: string | null | undefined): string {
  const who = typeof name === 'string' ? name.replace(/\s+/g, ' ').trim() : '';
  if (!who || who.includes('@') || who.length > 80) return NOT_STEWARD_FALLBACK;
  return `Signed in as ${who}, but this account is not a steward`;
}

function clip(value: unknown, max: number): string {
  return String(value ?? '').slice(0, max);
}

function asState(value: unknown, fallback: BeneState = 'blue'): BeneState {
  return VALID_STATES.includes(value as BeneState) ? (value as BeneState) : fallback;
}

function cleanHistory(value: unknown, state: BeneState): BeneHistory[] {
  const rows = Array.isArray(value) ? value.slice(0, 500) : [];
  const history = rows.map(item => {
    const row = item && typeof item === 'object' ? item as Record<string, unknown> : {};
    return {
      state: asState(row.state, state),
      note: clip(row.note, 500),
      time: clip(row.time, 40) || new Date().toISOString(),
    };
  });
  return history.length ? history : [{ state, note: 'Signal logged', time: new Date().toISOString() }];
}

function cleanProfile(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

/** Accepts one beneficiary write. Empty names are refused. */
export function cleanBeneWrite(input: unknown): BeneWrite | null {
  if (!input || typeof input !== 'object') return null;
  const row = input as Record<string, unknown>;
  const name = clip(row.name, 200).trim();
  if (!name) return null;
  const state = asState(row.state);
  return {
    name,
    state,
    archetype: clip(row.archetype, 100) || 'Seeker',
    custom: clip(row.custom, 500),
    notes: clip(row.notes, 5000),
    profile: cleanProfile(row.profile),
    history: cleanHistory(row.history, state),
  };
}

export function cleanBeneWrites(input: unknown): BeneWrite[] | null {
  if (!Array.isArray(input) || input.length < 1 || input.length > 200) return null;
  const rows = input.map(cleanBeneWrite);
  if (rows.some(row => row === null)) return null;
  return rows as BeneWrite[];
}

export function beneFromRow(row: unknown): BeneRecord | null {
  if (!row || typeof row !== 'object') return null;
  const record = row as Record<string, unknown>;
  const id = typeof record.id === 'number' ? record.id : Number(record.id);
  if (!Number.isInteger(id) || id < 1) return null;
  const write = cleanBeneWrite(record);
  if (!write) return null;
  return {
    id,
    ...write,
    created_at: clip(record.created_at, 40) || new Date().toISOString(),
    updated_at: clip(record.updated_at, 40) || new Date().toISOString(),
  };
}

export function parseDashboardAction(body: unknown):
  | { action: 'create'; row: BeneWrite }
  | { action: 'import'; rows: BeneWrite[] }
  | { action: 'update'; id: number; state: BeneState; history: BeneHistory[] }
  | { action: 'delete'; id: number }
  | { action: 'clear' }
  | null {
  if (!body || typeof body !== 'object') return null;
  const input = body as Record<string, unknown>;
  if (input.action === 'create') {
    const row = cleanBeneWrite(input.row ?? input);
    return row ? { action: 'create', row } : null;
  }
  if (input.action === 'import') {
    const rows = cleanBeneWrites(input.rows);
    return rows ? { action: 'import', rows } : null;
  }
  if (input.action === 'update') {
    const id = typeof input.id === 'number' ? input.id : Number(input.id);
    if (!Number.isInteger(id) || id < 1) return null;
    const state = asState(input.state);
    return { action: 'update', id, state, history: cleanHistory(input.history, state) };
  }
  if (input.action === 'delete') {
    const id = typeof input.id === 'number' ? input.id : Number(input.id);
    if (!Number.isInteger(id) || id < 1) return null;
    return { action: 'delete', id };
  }
  if (input.action === 'clear') return { action: 'clear' };
  return null;
}
