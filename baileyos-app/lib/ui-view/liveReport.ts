/**
 * Session copy of a real Data Nest validation package.
 * Cockpit Convene reads this. Nothing here invents a report.
 */

export const NEST_SEAL_KEY = 'baileyos_data_nest_seal_v1';

export type LiveReport = {
  report_canonical_json: string;
  report_sha256: string;
  input_sha256: string;
  input_canonical_json: string;
  report: Record<string, unknown>;
};

function hex64(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
}

export function parseLiveReport(value: unknown): LiveReport | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  if (typeof row.report_canonical_json !== 'string' || row.report_canonical_json.length < 2) return null;
  if (!hex64(row.report_sha256) || !hex64(row.input_sha256)) return null;
  if (typeof row.input_canonical_json !== 'string' || row.input_canonical_json.length < 2) return null;
  if (!row.report || typeof row.report !== 'object') return null;
  return {
    report_canonical_json: row.report_canonical_json,
    report_sha256: row.report_sha256,
    input_sha256: row.input_sha256,
    input_canonical_json: row.input_canonical_json,
    report: row.report as Record<string, unknown>,
  };
}

export function readLiveReport(
  storage: Pick<Storage, 'getItem'> | null,
): LiveReport | null {
  if (!storage) return null;
  try {
    return parseLiveReport(JSON.parse(storage.getItem(NEST_SEAL_KEY) || 'null'));
  } catch {
    return null;
  }
}

export function writeLiveReport(
  storage: Pick<Storage, 'setItem'> | null,
  value: unknown,
): LiveReport | null {
  const report = parseLiveReport(value);
  if (!storage || !report) return null;
  storage.setItem(NEST_SEAL_KEY, JSON.stringify(report));
  return report;
}

export function clearLiveReport(storage: Pick<Storage, 'removeItem'> | null): void {
  storage?.removeItem(NEST_SEAL_KEY);
}

export const CONVENE_NEEDS_REPORT =
  'No live Data Nest report is attached. Open Data Nest, set a place, and run Python validation first.';
