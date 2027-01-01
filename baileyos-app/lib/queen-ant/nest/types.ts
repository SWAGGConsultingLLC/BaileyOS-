/** Shared nest telemetry read model. Queen Ant V3 is not used here. */

export const PRIVACY_CLASSES = ['public_aggregate', 'steward_only'] as const;
export type PrivacyClass = (typeof PRIVACY_CLASSES)[number];

export const RETENTION_DAYS = 28;
export const RETENTION_MS = RETENTION_DAYS * 24 * 60 * 60 * 1000;
export const DEFAULT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export type NestSignal = {
  source: string;
  kind: string;
  occurred_at: string;
  privacy_class: PrivacyClass;
  region_h3: string | null;
  summary: string;
  ref: string;
};

export type CanonVerseHit = {
  source: 'canon_81';
  book: number;
  bookName: string;
  chapter: number;
  verse: number | string;
  text: string;
  ref: string;
};

export type ScoredSignal = NestSignal & {
  agreement: number;
  evidence_label: 'evidence weighting';
};

export type ScoredCanonHit = CanonVerseHit & {
  agreement: number;
  evidence_label: 'evidence weighting';
};

export type NestPanels = {
  happening: string[];
  sure: string[];
  steward: string[];
};

export type NestSearchResult = {
  query: string;
  source: string | null;
  since: string | null;
  steward: boolean;
  agreement_formula: string;
  v3: 'WITHHELD pending D18';
  panels: NestPanels;
  signals: ScoredSignal[];
  canon: ScoredCanonHit[];
  incomplete_sources: string[];
};

export const AGREEMENT_FORMULA =
  'agreement = number of distinct source labels whose matched rows share at least one query token with this result, inside the selected time window. Canon verses count as source canon_81. This counts labels. It does not prove independent observations. This is evidence weighting, not a ruling.';

export const SOURCE_UNAVAILABLE = 'source unavailable in this read';

export const RETAINED_SOURCES = new Set([
  'visit_events',
  'placements',
  'signal_ark_layer_log',
  'landing_stone_handovers',
  'landing_stone_private_nest_pins',
  'feed_snapshots',
  'age_verifications',
  'suite_dm_reports',
  'user_acts',
]);
