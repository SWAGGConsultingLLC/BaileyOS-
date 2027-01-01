import { admin } from '../supabaseAdmin';
import { schemaMissing } from '../landing-stone/handover';
import {
  BENE_TABLE,
  beneFromRow,
  type BeneRecord,
  type BeneState,
  type BeneHistory,
  type BeneWrite,
} from './dashboard';

const SELECT = 'id, name, state, archetype, custom, notes, profile, history, created_at, updated_at';

export async function listBeneficiaries(): Promise<{ connected: boolean; rows: BeneRecord[] }> {
  const { data, error } = await admin().from(BENE_TABLE).select(SELECT).order('created_at', { ascending: false });
  if (error && schemaMissing(error)) return { connected: false, rows: [] };
  if (error) throw new Error('read failed');
  return { connected: true, rows: (data ?? []).map(beneFromRow).filter((row): row is BeneRecord => row !== null) };
}

export async function insertBeneficiaries(rows: BeneWrite[]): Promise<BeneRecord[]> {
  const now = new Date().toISOString();
  const { data, error } = await admin()
    .from(BENE_TABLE)
    .insert(rows.map(row => ({ ...row, created_at: now, updated_at: now })))
    .select(SELECT);
  if (error) throw new Error(schemaMissing(error) ? 'missing' : 'write failed');
  return (data ?? []).map(beneFromRow).filter((row): row is BeneRecord => row !== null);
}

export async function updateBeneficiary(id: number, state: BeneState, history: BeneHistory[]): Promise<BeneRecord | null> {
  const { data, error } = await admin()
    .from(BENE_TABLE)
    .update({ state, history, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select(SELECT)
    .maybeSingle();
  if (error) throw new Error(schemaMissing(error) ? 'missing' : 'write failed');
  return beneFromRow(data);
}

export async function deleteBeneficiary(id: number): Promise<void> {
  const { error } = await admin().from(BENE_TABLE).delete().eq('id', id);
  if (error) throw new Error(schemaMissing(error) ? 'missing' : 'write failed');
}

export async function clearBeneficiaries(): Promise<void> {
  const { error } = await admin().from(BENE_TABLE).delete().gte('id', 1);
  if (error) throw new Error(schemaMissing(error) ? 'missing' : 'write failed');
}
