import { admin } from '../supabaseAdmin';
import { ARCHIVE_NOT_CONNECTED, ARCHIVE_NOT_TIED, DEFAULT_LAYERS, DEPTHS, type DepthId, type LayerSetting } from './reveal';

export const LAYER_TABLE = 'signal_ark_layers';
export const LAYER_LOG_TABLE = 'signal_ark_layer_log';
export const MIGRATION_FILE = '20261215170000_signal_ark_depth_layers.sql';
export const NOT_CONNECTED_NOTE = 'Layer controls are not connected. The migration is waiting on approval. Nothing was saved.';

const RETENTION_MS = 28 * 24 * 60 * 60 * 1000;

export function cleanLayerRow(row: unknown): LayerSetting | null {
  if (!row || typeof row !== 'object') return null;
  const record = row as { layer_id?: unknown; id?: unknown; enabled?: unknown; reveals?: unknown };
  const id = record.layer_id ?? record.id;
  if (typeof id !== 'string' || !(DEPTHS as readonly string[]).includes(id)) return null;
  if (typeof record.enabled !== 'boolean') return null;
  if (typeof record.reveals !== 'string') return null;
  const reveals = record.reveals.replace(/\s+/g, ' ').trim();
  if (reveals.length < 1 || reveals.length > 240) return null;
  return { id: id as DepthId, enabled: record.enabled, reveals };
}

export function mergeLayers(rows: unknown): { connected: boolean; layers: LayerSetting[] } {
  if (!Array.isArray(rows)) return { connected: false, layers: DEFAULT_LAYERS.map(layer => ({ ...layer })) };
  const cleaned = rows.map(cleanLayerRow).filter((layer): layer is LayerSetting => layer !== null);
  const byId = new Map(DEFAULT_LAYERS.map(layer => [layer.id, { ...layer }]));
  for (const layer of cleaned) byId.set(layer.id, layer);
  return { connected: true, layers: DEPTHS.map(id => byId.get(id)!) };
}

export function cleanLayerInput(input: unknown): LayerSetting[] | null {
  if (!input || typeof input !== 'object') return null;
  const layers = (input as { layers?: unknown }).layers;
  if (!Array.isArray(layers) || layers.length !== DEPTHS.length) return null;
  const cleaned = layers.map(cleanLayerRow);
  if (cleaned.some(layer => layer === null)) return null;
  const ids = cleaned.map(layer => layer!.id);
  if (new Set(ids).size !== DEPTHS.length) return null;
  if (!DEPTHS.every(id => ids.includes(id))) return null;
  return DEPTHS.map(id => cleaned.find(layer => layer!.id === id)!);
}

export async function readLayerSettings(): Promise<{ connected: boolean; layers: LayerSetting[] }> {
  try {
    const { data, error } = await admin().from(LAYER_TABLE).select('layer_id, enabled, reveals');
    if (error) return { connected: false, layers: DEFAULT_LAYERS.map(layer => ({ ...layer })) };
    return mergeLayers(data);
  } catch {
    return { connected: false, layers: DEFAULT_LAYERS.map(layer => ({ ...layer })) };
  }
}

export async function writeLayerSettings(layers: LayerSetting[]): Promise<{ connected: boolean; saved: boolean; note: string }> {
  try {
    const { error } = await admin().from(LAYER_TABLE).upsert(
      layers.map(layer => ({
        layer_id: layer.id,
        enabled: layer.enabled,
        reveals: layer.reveals,
        updated_at: new Date().toISOString(),
      })),
      { onConflict: 'layer_id' },
    );
    if (error) return { connected: false, saved: false, note: NOT_CONNECTED_NOTE };
    const logged = await admin().from(LAYER_LOG_TABLE).insert(
      layers.map(layer => ({ layer_id: layer.id, enabled: layer.enabled })),
    );
    if (!logged.error) {
      const cutoff = new Date(Date.now() - RETENTION_MS).toISOString();
      await admin().from(LAYER_LOG_TABLE).delete().lt('created_at', cutoff);
    }
    return { connected: true, saved: true, note: 'Layer controls saved.' };
  } catch {
    return { connected: false, saved: false, note: NOT_CONNECTED_NOTE };
  }
}

export async function readArchiveLink(): Promise<{ connected: boolean; tied: false; note: string }> {
  try {
    const { error } = await admin().from('ark_entries').select('id', { count: 'exact', head: true });
    if (error) return { connected: false, tied: false, note: ARCHIVE_NOT_CONNECTED };
    return { connected: true, tied: false, note: ARCHIVE_NOT_TIED };
  } catch {
    return { connected: false, tied: false, note: ARCHIVE_NOT_CONNECTED };
  }
}
