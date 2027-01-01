import { loadCanonVerses, searchCanonVerses, type ParsedVerse } from './canon';
import { filterByPrivacy, publicAgreementSignals } from './privacy';
import { loadNestSignals } from './record';
import { inWindow, parseSince } from './retention';
import { queryTokens, resultAgreement, signalHaystack, textMentions } from './score';
import {
  AGREEMENT_FORMULA,
  SOURCE_UNAVAILABLE,
  type CanonVerseHit,
  type NestPanels,
  type NestSearchResult,
  type NestSignal,
  type ScoredCanonHit,
  type ScoredSignal,
} from './types';

function toCanonHit(verse: ParsedVerse): CanonVerseHit {
  return {
    source: 'canon_81',
    book: verse.book,
    bookName: verse.bookName,
    chapter: verse.chapter,
    verse: verse.verse,
    text: verse.text,
    ref: `canon:${verse.book}:${verse.chapter}:${verse.verse}`,
  };
}

const GATE_CATEGORIES = ['gate_shown', 'gate_yes', 'gate_no', 'backed_out'] as const;

export function buildPanels(signals: NestSignal[], steward: boolean, incomplete: string[] = []): NestPanels {
  const live = signals.filter((row) => ['usgs', 'nws', 'cdot', 'eonet', 'wfigs'].includes(row.source));
  const visits = signals.filter((row) => row.source === 'visit_category_totals');
  const placements = signals.find((row) => row.source === 'placed_count');
  const gateTotals = visits.filter((row) => GATE_CATEGORIES.some((category) => row.summary.includes(category)));
  const happening = [
    live.length ? `${live.length} live feed rows are in the current read.` : 'No live feed rows answered this read.',
    visits.length ? visits.map((row) => row.summary).join(' ') : 'Visit totals are not in this read.',
    placements ? placements.summary : 'Placement total is not in this read.',
  ];
  if (incomplete.length) {
    happening.push(`${SOURCE_UNAVAILABLE}: ${incomplete.join(', ')}.`);
  }
  const sources = new Set(signals.map((row) => row.source));
  const sure = [
    `${sources.size} distinct source labels are in this read.`,
    'Agreement counts distinct source labels. It does not prove independent observations.',
    'Agreement scores are evidence weighting. They are not a ruling.',
    'Queen Ant V3 stays WITHHELD pending D18. This search does not convene V3.',
  ];
  if (incomplete.length) sure.push(SOURCE_UNAVAILABLE);
  const stewardLines = steward
    ? signals.filter((row) => row.privacy_class === 'steward_only').slice(0, 8).map((row) => row.summary)
    : ['Steward-only rows stay hidden until the existing Steward check passes.'];
  if (steward && !stewardLines.length) stewardLines.push('No Steward-only rows are in the current window.');
  stewardLines.push('Moon check-ins stay on a signed cookie. No count table exists.');
  stewardLines.push(
    gateTotals.length
      ? `Age gate events are server-side categorical counts: ${gateTotals.map((row) => row.summary).join(' ')}`
      : 'Age gate events are server-side categorical counts for gate_shown, gate_yes, gate_no, and backed_out.',
  );
  if (incomplete.length) stewardLines.push(SOURCE_UNAVAILABLE);
  return { happening, sure, steward: stewardLines };
}

export async function searchNest(input: {
  q?: string | null;
  source?: string | null;
  since?: string | null;
  steward: boolean;
  now?: Date;
  signals?: NestSignal[];
  incompleteSources?: string[];
  canonVerses?: ParsedVerse[];
  fetchImpl?: typeof fetch;
}): Promise<NestSearchResult> {
  const now = input.now ?? new Date();
  const query = (input.q ?? '').trim();
  const source = input.source?.trim() || null;
  const sinceDate = parseSince(input.since ?? null, now);
  const tokens = queryTokens(query);

  const loaded = input.signals
    ? { signals: input.signals, incomplete: input.incompleteSources ?? [] }
    : await loadNestSignals({ now, fetchImpl: input.fetchImpl });
  const visible = filterByPrivacy(loaded.signals, input.steward)
    .filter((row) => inWindow(row.occurred_at, sinceDate, now) || row.kind.endsWith('_total') || row.kind === 'canon_read_count' || row.kind === 'question_tally' || row.kind === 'ark_layer' || row.kind === 'canon_inquiry')
    .filter((row) => !source || row.source === source);

  const agreementRows = publicAgreementSignals(visible, input.steward);
  const matchedSignals = visible.filter((row) => textMentions(signalHaystack(row), tokens)).slice(0, 80);

  const verses = input.canonVerses ?? await loadCanonVerses(input.fetchImpl ?? fetch);
  const canonHits = (!source || source === 'canon_81')
    ? searchCanonVerses(verses, tokens, 40).map(toCanonHit)
    : [];

  const scoredSignals: ScoredSignal[] = matchedSignals.map((row) => ({
    ...row,
    agreement: resultAgreement(signalHaystack(row), tokens, agreementRows, canonHits),
    evidence_label: 'evidence weighting',
  }));
  const scoredCanon: ScoredCanonHit[] = canonHits.map((hit) => ({
    ...hit,
    agreement: resultAgreement(`${hit.bookName} ${hit.text}`, tokens, agreementRows, canonHits),
    evidence_label: 'evidence weighting',
  }));

  return {
    query,
    source,
    since: sinceDate ? sinceDate.toISOString() : null,
    steward: input.steward,
    agreement_formula: AGREEMENT_FORMULA,
    v3: 'WITHHELD pending D18',
    panels: buildPanels(visible, input.steward, loaded.incomplete),
    signals: scoredSignals,
    canon: scoredCanon,
    incomplete_sources: loaded.incomplete,
  };
}
