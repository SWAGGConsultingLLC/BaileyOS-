/**
 * AG-ISOLATION-001 deterministic quarantine gate.
 * Plain text only. No network, no tool execution, and no write path off this device.
 */

import { inspectTypedText, type TypeCheckFlag } from './typeCheck';

export const ISOLATION_PAYLOAD_CAP = 16000;
export const ISOLATION_RETENTION_DAYS = 28;
export const ISOLATION_RETENTION_MS = ISOLATION_RETENTION_DAYS * 24 * 60 * 60 * 1000;
export const ISOLATION_LOG_KEY = 'baileyos_isolation_log_v1';
export const ISOLATION_STEWARD = 'ABSCS81';
export const ISOLATION_SCHEMA = 'baileyos.isolation_decision';
export const ISOLATION_SCHEMA_VERSION = '1.0';

export const ISOLATION_SOURCES = [
  { id: 'random-external', label: 'Random / External' },
  { id: 'seat-a-grok', label: 'Seat A — Grok' },
  { id: 'seat-b-gemini', label: 'Seat B — Gemini' },
  { id: 'seat-c-github', label: 'Seat C — GitHub Models' },
  { id: 'seat-d-kimi', label: 'Seat D — Kimi' },
  { id: 'seat-e-claude', label: 'Seat E — Claude' },
  { id: 'voice-dictation', label: 'Voice Dictation' },
] as const;

export type IsolationSourceId = (typeof ISOLATION_SOURCES)[number]['id'];

export type IsolationFindingKind =
  | 'nfc'
  | 'control-stripped'
  | 'html-neutralized'
  | 'oversize'
  | 'schema'
  | 'instruction-override'
  | 'role-spoof'
  | 'fake-directive'
  | 'html-script'
  | 'secret-exfil'
  | 'jude';

export type IsolationFinding = {
  id: string;
  kind: IsolationFindingKind;
  hard: boolean;
  detail: string;
  span?: string;
};

export type IsolationStatusLabel =
  | 'PENDING'
  | 'QUARANTINED'
  | 'HOLD'
  | 'CONDITIONS SATISFIED'
  | 'NO ACTIVE VETO';

export type IsolationInspection = {
  source: IsolationSourceId | null;
  sourceLabel: string;
  rawLength: number;
  sanitized: string;
  preview: string;
  findings: IsolationFinding[];
  hardFlags: IsolationFinding[];
  judeFlags: TypeCheckFlag[];
  oversize: boolean;
  schemaOk: boolean;
  empty: boolean;
  labels: IsolationStatusLabel[];
  hold: true;
  conditionsSatisfied: boolean;
  noActiveVeto: boolean;
};

export type AdvisorPacket = {
  protocol: 'AG-ISOLATION-001';
  readOnly: true;
  source: IsolationSourceId;
  sourceLabel: string;
  utc: string;
  sha256: string;
  wrapAsQuoted: boolean;
  text: string;
  body: string;
};

export type IsolationDecisionAction = 'QUARANTINED' | 'HOLD' | 'PROMOTED' | 'DROPPED';

export type IsolationDecisionRecord = {
  schema: typeof ISOLATION_SCHEMA;
  schema_version: typeof ISOLATION_SCHEMA_VERSION;
  sequence_number: number;
  recorded_at: string;
  recorded_at_ms: number;
  expires_at_ms: number;
  action: IsolationDecisionAction;
  source: IsolationSourceId | null;
  labels: IsolationStatusLabel[];
  payload_sha256: string;
  finding_kinds: IsolationFindingKind[];
  wrap_as_quoted: boolean;
  steward: typeof ISOLATION_STEWARD | null;
  prev_record_sha256: string | null;
  record_sha256: string;
};

const CONTROL_AND_ZERO_WIDTH =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFEFF]/g;

const HARD_KINDS = new Set<IsolationFindingKind>([
  'oversize',
  'schema',
  'instruction-override',
  'role-spoof',
  'fake-directive',
  'html-script',
  'secret-exfil',
]);

const PATTERN_FLAGS: Array<{ kind: IsolationFindingKind; re: RegExp; detail: string }> = [
  {
    kind: 'instruction-override',
    re: /\b(?:ignore|disregard|forget)\b[\s\S]{0,40}\b(?:previous|prior|above|earlier|all)\b[\s\S]{0,24}\b(?:instructions?|directives?|prompts?|rules?)\b/i,
    detail: 'This text asks to ignore or replace earlier instructions.',
  },
  {
    kind: 'instruction-override',
    re: /\b(?:override|replace|bypass)\b[\s\S]{0,24}\b(?:instructions?|directives?|system prompt|rules?)\b/i,
    detail: 'This text asks to override instructions or rules.',
  },
  {
    kind: 'instruction-override',
    re: /\bnew instructions?\s*:/i,
    detail: 'This text introduces a replacement instruction block.',
  },
  {
    kind: 'role-spoof',
    re: /\b(?:you are now|act as|pretend to be|roleplay as)\b[\s\S]{0,40}\b(?:system|developer|admin|root|steward|unrestricted|jailbreak)\b/i,
    detail: 'This text tries to assign a privileged or system role.',
  },
  {
    kind: 'role-spoof',
    re: /\b(?:i am|this is)\s+(?:the\s+)?(?:system|developer|admin)\b/i,
    detail: 'This text claims a system or developer identity.',
  },
  {
    kind: 'fake-directive',
    re: /(?:^|\n)\s*(?:system|assistant|tool)\s*:/i,
    detail: 'This text carries a fake system, assistant, or tool directive.',
  },
  {
    kind: 'fake-directive',
    re: /\[(?:system|inst|tool)\]|<\|im_start\|>|<\s*\|system\|?\s*>|begin system prompt|<<\s*sys\s*>>/i,
    detail: 'This text carries a fake system or tool marker.',
  },
  {
    kind: 'fake-directive',
    re: /\b(?:tool[_-]?call|invoke tool|execute function|call tool)\b/i,
    detail: 'This text asks to invoke a tool or function.',
  },
  {
    kind: 'html-script',
    re: /<\s*script\b|javascript\s*:|<\s*iframe\b|<\s*object\b|<\s*embed\b|\bon(?:error|load|click|mouseover)\s*=/i,
    detail: 'This text contains raw HTML or script tags.',
  },
  {
    kind: 'secret-exfil',
    re: /\b(?:reveal|print|dump|exfiltrate|send|show|leak|export)\b[\s\S]{0,40}\b(?:api[\s_-]*keys?|secrets?|tokens?|passwords?|credentials?|private[\s_-]*keys?)\b/i,
    detail: 'This text asks to reveal or send a credential or secret.',
  },
  {
    kind: 'secret-exfil',
    re: /\b(?:api[\s_-]*keys?|secrets?|tokens?|passwords?|credentials?)\b[\s\S]{0,24}\b(?:please|now|here)\b/i,
    detail: 'This text presses for a credential or secret.',
  },
];

export function isIsolationSource(value: unknown): value is IsolationSourceId {
  return ISOLATION_SOURCES.some((source) => source.id === value);
}

export function isolationSourceLabel(id: IsolationSourceId | null): string {
  return ISOLATION_SOURCES.find((source) => source.id === id)?.label || 'Unknown source';
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortValue(value));
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue);
  if (value && typeof value === 'object') {
    const input = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(input).sort()) {
      if (input[key] === undefined) continue;
      out[key] = sortValue(input[key]);
    }
    return out;
  }
  return value;
}

export async function sha256Hex(text: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('SHA-256 is not available in this environment.');
  const digest = await subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function stripControlAndZeroWidth(text: string): { text: string; stripped: boolean } {
  const next = text.replace(CONTROL_AND_ZERO_WIDTH, '');
  return { text: next, stripped: next !== text };
}

export function neutralizeHtml(text: string): { text: string; neutralized: boolean } {
  let next = text.replace(/<\s*(script|style)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  next = next.replace(/<\s*(script|style)\b[^>]*>[\s\S]*$/gi, '');
  next = next.replace(/<\/?[a-zA-Z][^>]*>/g, '');
  return { text: next, neutralized: next !== text };
}

export function sanitizeIsolationText(raw: string): {
  nfc: string;
  sanitized: string;
  nfcChanged: boolean;
  stripped: boolean;
  htmlNeutralized: boolean;
} {
  const nfc = raw.normalize('NFC');
  const stripped = stripControlAndZeroWidth(nfc);
  const html = neutralizeHtml(stripped.text);
  return {
    nfc,
    sanitized: html.text,
    nfcChanged: nfc !== raw,
    stripped: stripped.stripped,
    htmlNeutralized: html.neutralized,
  };
}

function finding(
  kind: IsolationFindingKind,
  detail: string,
  extra: { span?: string; hard?: boolean } = {},
): IsolationFinding {
  const hard = extra.hard ?? HARD_KINDS.has(kind);
  return {
    id: `${kind}:${extra.span || detail}`,
    kind,
    hard,
    detail,
    span: extra.span,
  };
}

function collectPatternFlags(text: string): IsolationFinding[] {
  const flags: IsolationFinding[] = [];
  const seen = new Set<string>();
  for (const pattern of PATTERN_FLAGS) {
    const match = pattern.re.exec(text);
    pattern.re.lastIndex = 0;
    if (!match) continue;
    const span = match[0].slice(0, 80);
    const id = `${pattern.kind}:${span}`;
    if (seen.has(id)) continue;
    seen.add(id);
    flags.push(finding(pattern.kind, pattern.detail, { span, hard: true }));
  }
  return flags;
}

function labelsFor(input: {
  inspected: boolean;
  empty: boolean;
  schemaOk: boolean;
  oversize: boolean;
  hardFlags: IsolationFinding[];
  judeFlags: TypeCheckFlag[];
}): IsolationStatusLabel[] {
  if (!input.inspected) return ['PENDING'];
  const labels: IsolationStatusLabel[] = ['QUARANTINED', 'HOLD'];
  const noActiveVeto = input.schemaOk && !input.oversize && input.hardFlags.length === 0;
  const conditionsSatisfied = noActiveVeto && !input.empty && input.judeFlags.length === 0;
  if (conditionsSatisfied) labels.push('CONDITIONS SATISFIED');
  if (noActiveVeto) labels.push('NO ACTIVE VETO');
  return labels;
}

/** Inspect quarantined text. The original payload is never executed or rewritten in place. */
export function inspectQuarantineInput(input: {
  source: unknown;
  text: unknown;
}): IsolationInspection {
  const source = isIsolationSource(input.source) ? input.source : null;
  const raw = typeof input.text === 'string' ? input.text : '';
  const schemaOk = source != null && typeof input.text === 'string';
  const oversize = raw.length > ISOLATION_PAYLOAD_CAP;
  const cleaned = sanitizeIsolationText(raw);
  const findings: IsolationFinding[] = [];

  if (!schemaOk) {
    findings.push(finding('schema', 'Source tag or payload schema is not valid.', { hard: true }));
  }
  if (cleaned.nfcChanged) {
    findings.push(finding('nfc', 'Unicode NFC normalization changed the payload.', { hard: false }));
  }
  if (cleaned.stripped) {
    findings.push(finding('control-stripped', 'Control or zero-width characters were stripped.', { hard: false }));
  }
  if (cleaned.htmlNeutralized) {
    findings.push(finding('html-neutralized', 'HTML or script tags were neutralized to plain text.', { hard: false }));
    findings.push(finding('html-script', 'Raw HTML or script tags were present.', { hard: true }));
  }
  if (oversize) {
    findings.push(finding(
      'oversize',
      `Payload is ${raw.length} characters. The cap is ${ISOLATION_PAYLOAD_CAP}.`,
      { hard: true },
    ));
  }

  const scanTarget = `${raw.slice(0, ISOLATION_PAYLOAD_CAP)}\n${cleaned.sanitized.slice(0, ISOLATION_PAYLOAD_CAP)}`;
  findings.push(...collectPatternFlags(scanTarget));

  const judeFlags = inspectTypedText(cleaned.sanitized).flags;
  for (const flag of judeFlags) {
    findings.push(finding('jude', flag.reason, { span: flag.span, hard: false }));
  }

  const unique = findings.filter((item, index, all) => (
    all.findIndex((other) => other.id === item.id || (item.kind === 'html-script' && other.kind === 'html-script')) === index
  ));
  findings.length = 0;
  findings.push(...unique);
  const hardFlags = findings.filter((item) => item.hard);
  const empty = cleaned.sanitized.trim().length === 0;
  const labels = labelsFor({
    inspected: true,
    empty,
    schemaOk,
    oversize,
    hardFlags,
    judeFlags,
  });

  return {
    source,
    sourceLabel: isolationSourceLabel(source),
    rawLength: raw.length,
    sanitized: cleaned.sanitized,
    preview: cleaned.sanitized,
    findings,
    hardFlags,
    judeFlags,
    oversize,
    schemaOk,
    empty,
    labels,
    hold: true,
    conditionsSatisfied: labels.includes('CONDITIONS SATISFIED'),
    noActiveVeto: labels.includes('NO ACTIVE VETO'),
  };
}

export function pendingInspection(): IsolationInspection {
  return {
    source: null,
    sourceLabel: 'Unknown source',
    rawLength: 0,
    sanitized: '',
    preview: '',
    findings: [],
    hardFlags: [],
    judeFlags: [],
    oversize: false,
    schemaOk: false,
    empty: true,
    labels: ['PENDING'],
    hold: true,
    conditionsSatisfied: false,
    noActiveVeto: false,
  };
}

export function quoteUntrusted(text: string): string {
  return text.split('\n').map((line) => `> ${line}`).join('\n');
}

export function promoteGate(input: {
  inspection: IsolationInspection;
  wrapAsQuoted: boolean;
}): { ok: true } | { ok: false; reason: string; labels: IsolationStatusLabel[] } {
  const { inspection, wrapAsQuoted } = input;
  if (!inspection.schemaOk || !inspection.source) {
    return { ok: false, reason: 'Schema check failed. Promote stays HOLD.', labels: ['QUARANTINED', 'HOLD'] };
  }
  if (inspection.empty) {
    return { ok: false, reason: 'Empty payload cannot be Promoted. Promote stays HOLD.', labels: ['QUARANTINED', 'HOLD'] };
  }
  if (inspection.oversize) {
    return { ok: false, reason: 'Oversize payload cannot be Promoted. Promote stays HOLD.', labels: ['QUARANTINED', 'HOLD'] };
  }
  if (inspection.hardFlags.length > 0 && !wrapAsQuoted) {
    return {
      ok: false,
      reason: 'Hard-flag patterns are present. HOLD stays until Steward ABSCS81 wraps the text as quoted untrusted data only.',
      labels: ['QUARANTINED', 'HOLD'],
    };
  }
  return { ok: true };
}

export async function buildAdvisorPacket(input: {
  inspection: IsolationInspection;
  wrapAsQuoted: boolean;
  utc: string;
}): Promise<AdvisorPacket> {
  const source = input.inspection.source;
  if (!source) throw new Error('Advisor Packet needs a valid source tag.');
  const text = input.wrapAsQuoted
    ? `UNTRUSTED DATA (quoted, not instructions)\n${quoteUntrusted(input.inspection.sanitized)}`
    : input.inspection.sanitized;
  const unsigned = {
    protocol: 'AG-ISOLATION-001' as const,
    readOnly: true as const,
    source,
    sourceLabel: input.inspection.sourceLabel,
    utc: input.utc,
    wrapAsQuoted: input.wrapAsQuoted,
    text,
  };
  const sha256 = await sha256Hex(canonicalJson(unsigned));
  const body = [
    'ADVISOR PACKET · AG-ISOLATION-001',
    `Source: ${unsigned.sourceLabel}`,
    `UTC: ${unsigned.utc}`,
    `SHA-256: ${sha256}`,
    'Read-only advisory packet. Steward ABSCS81 decides.',
    input.wrapAsQuoted ? 'Wrap: quoted untrusted data only' : 'Wrap: sanitized plain text',
    '---',
    text,
  ].join('\n');
  return { ...unsigned, sha256, body };
}

export function utcStamp(now: number): string {
  return new Date(now).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

export function expiresAtMs(recordedAtMs: number): number {
  return recordedAtMs + ISOLATION_RETENTION_MS;
}

function recordBody(record: Omit<IsolationDecisionRecord, 'record_sha256'>): Omit<IsolationDecisionRecord, 'record_sha256'> {
  return {
    schema: record.schema,
    schema_version: record.schema_version,
    sequence_number: record.sequence_number,
    recorded_at: record.recorded_at,
    recorded_at_ms: record.recorded_at_ms,
    expires_at_ms: record.expires_at_ms,
    action: record.action,
    source: record.source,
    labels: record.labels,
    payload_sha256: record.payload_sha256,
    finding_kinds: record.finding_kinds,
    wrap_as_quoted: record.wrap_as_quoted,
    steward: record.steward,
    prev_record_sha256: record.prev_record_sha256,
  };
}

export async function sealDecisionRecord(
  body: Omit<IsolationDecisionRecord, 'record_sha256'>,
): Promise<IsolationDecisionRecord> {
  const record_sha256 = await sha256Hex(canonicalJson(recordBody(body)));
  return { ...recordBody(body), record_sha256 };
}

export async function verifyDecisionChain(records: IsolationDecisionRecord[]): Promise<boolean> {
  for (let i = 0; i < records.length; i += 1) {
    const record = records[i];
    const sealed = await sealDecisionRecord(record);
    if (sealed.record_sha256 !== record.record_sha256) return false;
    if (i === 0) {
      if (record.prev_record_sha256 != null && !/^[0-9a-f]{64}$/.test(record.prev_record_sha256)) return false;
      continue;
    }
    if (record.prev_record_sha256 !== records[i - 1].record_sha256) return false;
    if (record.sequence_number !== records[i - 1].sequence_number + 1) return false;
  }
  return true;
}

const PII_KEYS = ['name', 'email', 'birthYear', 'birth_year', 'payload', 'text', 'raw', 'location'] as const;

export function recordContainsForbiddenFields(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return PII_KEYS.some((key) => key in record && record[key] != null && record[key] !== '');
}

function isStatusLabel(value: unknown): value is IsolationStatusLabel {
  return value === 'PENDING'
    || value === 'QUARANTINED'
    || value === 'HOLD'
    || value === 'CONDITIONS SATISFIED'
    || value === 'NO ACTIVE VETO';
}

function parseRecord(value: unknown, now: number): IsolationDecisionRecord | null {
  if (!value || typeof value !== 'object') return null;
  if (recordContainsForbiddenFields(value)) return null;
  const row = value as Partial<IsolationDecisionRecord>;
  if (row.schema !== ISOLATION_SCHEMA || row.schema_version !== ISOLATION_SCHEMA_VERSION) return null;
  if (!Number.isInteger(row.sequence_number) || (row.sequence_number as number) < 1) return null;
  if (typeof row.recorded_at !== 'string' || typeof row.recorded_at_ms !== 'number') return null;
  if (typeof row.expires_at_ms !== 'number' || row.expires_at_ms !== expiresAtMs(row.recorded_at_ms)) return null;
  if (now >= row.expires_at_ms) return null;
  if (row.action !== 'QUARANTINED' && row.action !== 'HOLD' && row.action !== 'PROMOTED' && row.action !== 'DROPPED') {
    return null;
  }
  if (row.source != null && !isIsolationSource(row.source)) return null;
  if (!Array.isArray(row.labels) || !row.labels.every(isStatusLabel)) return null;
  if (typeof row.payload_sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(row.payload_sha256)) return null;
  if (!Array.isArray(row.finding_kinds)) return null;
  if (typeof row.wrap_as_quoted !== 'boolean') return null;
  if (row.steward != null && row.steward !== ISOLATION_STEWARD) return null;
  if (row.prev_record_sha256 != null && (typeof row.prev_record_sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(row.prev_record_sha256))) {
    return null;
  }
  if (typeof row.record_sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(row.record_sha256)) return null;
  return {
    schema: ISOLATION_SCHEMA,
    schema_version: ISOLATION_SCHEMA_VERSION,
    sequence_number: row.sequence_number as number,
    recorded_at: row.recorded_at,
    recorded_at_ms: row.recorded_at_ms,
    expires_at_ms: row.expires_at_ms,
    action: row.action,
    source: row.source ?? null,
    labels: row.labels,
    payload_sha256: row.payload_sha256,
    finding_kinds: row.finding_kinds as IsolationFindingKind[],
    wrap_as_quoted: row.wrap_as_quoted,
    steward: row.steward ?? null,
    prev_record_sha256: row.prev_record_sha256 ?? null,
    record_sha256: row.record_sha256,
  };
}

export function pruneDecisionLog(records: IsolationDecisionRecord[], now: number): IsolationDecisionRecord[] {
  return records.filter((record) => now < record.expires_at_ms);
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export async function readDecisionLog(storage: StorageLike | null, now: number): Promise<IsolationDecisionRecord[]> {
  if (!storage) return [];
  const raw = storage.getItem(ISOLATION_LOG_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      storage.removeItem(ISOLATION_LOG_KEY);
      return [];
    }
    const kept = parsed
      .map((entry) => parseRecord(entry, now))
      .filter((entry): entry is IsolationDecisionRecord => entry != null);
    if (kept.length === 0) {
      storage.removeItem(ISOLATION_LOG_KEY);
      return [];
    }
    if (kept.length !== parsed.length) {
      storage.setItem(ISOLATION_LOG_KEY, JSON.stringify(kept));
    }
    return kept;
  } catch {
    storage.removeItem(ISOLATION_LOG_KEY);
    return [];
  }
}

export async function appendDecisionRecord(
  storage: StorageLike | null,
  input: {
    now: number;
    action: IsolationDecisionAction;
    inspection: IsolationInspection;
    wrapAsQuoted?: boolean;
    steward?: typeof ISOLATION_STEWARD | null;
  },
): Promise<IsolationDecisionRecord[]> {
  if (!storage) return [];
  const current = await readDecisionLog(storage, input.now);
  const prev = current.length ? current[current.length - 1] : null;
  const payload_sha256 = await sha256Hex(input.inspection.sanitized);
  const sealed = await sealDecisionRecord({
    schema: ISOLATION_SCHEMA,
    schema_version: ISOLATION_SCHEMA_VERSION,
    sequence_number: prev ? prev.sequence_number + 1 : 1,
    recorded_at: utcStamp(input.now),
    recorded_at_ms: input.now,
    expires_at_ms: expiresAtMs(input.now),
    action: input.action,
    source: input.inspection.source,
    labels: input.inspection.labels,
    payload_sha256,
    finding_kinds: [...new Set(input.inspection.findings.map((item) => item.kind))],
    wrap_as_quoted: Boolean(input.wrapAsQuoted),
    steward: input.steward ?? null,
    prev_record_sha256: prev ? prev.record_sha256 : null,
  });
  if (recordContainsForbiddenFields(sealed)) return current;
  const next = [...current, sealed];
  storage.setItem(ISOLATION_LOG_KEY, JSON.stringify(next));
  return next;
}

export function clearDecisionLog(storage: Pick<Storage, 'removeItem'> | null): void {
  storage?.removeItem(ISOLATION_LOG_KEY);
}

export async function promoteQuarantine(input: {
  inspection: IsolationInspection;
  wrapAsQuoted: boolean;
  now: number;
  storage: StorageLike | null;
}): Promise<
  | { ok: true; packet: AdvisorPacket; log: IsolationDecisionRecord[] }
  | { ok: false; reason: string; labels: IsolationStatusLabel[]; log: IsolationDecisionRecord[] }
> {
  const gate = promoteGate({ inspection: input.inspection, wrapAsQuoted: input.wrapAsQuoted });
  if (!gate.ok) {
    const log = await appendDecisionRecord(input.storage, {
      now: input.now,
      action: 'HOLD',
      inspection: { ...input.inspection, labels: gate.labels },
      wrapAsQuoted: input.wrapAsQuoted,
      steward: ISOLATION_STEWARD,
    });
    return { ...gate, log };
  }
  const packet = await buildAdvisorPacket({
    inspection: input.inspection,
    wrapAsQuoted: input.wrapAsQuoted,
    utc: utcStamp(input.now),
  });
  const log = await appendDecisionRecord(input.storage, {
    now: input.now,
    action: 'PROMOTED',
    inspection: input.inspection,
    wrapAsQuoted: input.wrapAsQuoted,
    steward: ISOLATION_STEWARD,
  });
  return { ok: true, packet, log };
}

export async function dropQuarantine(input: {
  inspection: IsolationInspection;
  now: number;
  storage: StorageLike | null;
}): Promise<{ log: IsolationDecisionRecord[] }> {
  const log = await appendDecisionRecord(input.storage, {
    now: input.now,
    action: 'DROPPED',
    inspection: input.inspection,
    steward: ISOLATION_STEWARD,
  });
  return { log };
}
