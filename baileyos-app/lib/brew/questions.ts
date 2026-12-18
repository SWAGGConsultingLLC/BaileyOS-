import {
  QUESTION_ID,
  QUESTION_PROMPT,
  VOTE_OPTIONS,
  questionIsClosed,
  type QuestionWindow,
  type VoteOption,
} from './question001';

export const QUESTIONS_MIGRATION = '20261218190500_consensus_questions.sql';
export const QUESTIONS_NOT_CONNECTED = 'Question controls are not connected. The migration is not applied. Nothing was saved. 360° Brewing keeps Question #001.';
export const QUESTIONS_RETENTION = 'Votes stay on record. This form stores no name, email, or account id. No timer deletes a vote.';

export const QUESTION_STATUSES = ['draft', 'open', 'closed'] as const;
export type QuestionStatus = (typeof QUESTION_STATUSES)[number];

const PROMPT_MAX = 800;
const CHOICE_MAX = 160;
const UTC_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?Z$/;

export type QuestionDraft = {
  id: string;
  prompt: string;
  choiceA: string;
  choiceB: string;
  choiceC: string;
  opensAt: string | null;
  closesAt: string | null;
  status: QuestionStatus;
};

export type StoredQuestion = QuestionDraft & {
  archived: boolean;
  voteCount: number | null;
};

export type ManagedQuestion = StoredQuestion & { active: boolean };

export type QuestionCatalogView = {
  connected: boolean;
  activeId: string;
  migration: string;
  notice: string | null;
  retention: string;
  questions: ManagedQuestion[];
  saved?: boolean;
};

export type QuestionWrite = { ok: true } | { ok: false; error: string };

export function questionKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{3}$/.test(value);
}

export function questionChoices(question: Pick<QuestionDraft, 'choiceA' | 'choiceB' | 'choiceC'>): { option: VoteOption; label: string }[] {
  return [
    { option: 'A', label: question.choiceA },
    { option: 'B', label: question.choiceB },
    { option: 'C', label: question.choiceC },
  ];
}

export function codeQuestion001(): QuestionDraft & { archived: false } {
  return {
    id: QUESTION_ID,
    prompt: QUESTION_PROMPT,
    choiceA: VOTE_OPTIONS[0].label,
    choiceB: VOTE_OPTIONS[1].label,
    choiceC: VOTE_OPTIONS[2].label,
    opensAt: null,
    closesAt: null,
    status: 'open',
    archived: false,
  };
}

/** True when the consensus question columns or the active pointer are not in this database yet. */
export function schemaMissing(error: { message?: string; code?: string } | null | undefined): boolean {
  const text = `${error?.code ?? ''} ${error?.message ?? ''}`;
  return /PGRST204|PGRST205|42P01|42703|schema cache|does not exist/i.test(text);
}

/**
 * Missing migration uses Question #001.
 * An empty pointer also uses Question #001, and that case is not a migration fallback.
 */
export function resolveActiveId(input: { missing: boolean; id: unknown }): { id: string; fallback: boolean } {
  if (input.missing) return { id: QUESTION_ID, fallback: true };
  if (questionKey(input.id)) return { id: input.id, fallback: false };
  return { id: QUESTION_ID, fallback: false };
}

export function showActiveCard(question: { id?: unknown; fallback?: unknown } | null): boolean {
  return Boolean(question && question.fallback !== true && questionKey(question.id) && question.id !== QUESTION_ID);
}

export function questionPath(id: string): string {
  return id === QUESTION_ID ? '/brew/q/001' : `/brew/q/${id}`;
}

export function choiceLabel(options: readonly { option: string; label: string }[], option: string): string {
  return options.find(item => item.option === option)?.label || option;
}

export function blankQuestion(): QuestionDraft {
  return { id: '', prompt: '', choiceA: '', choiceB: '', choiceC: '', opensAt: null, closesAt: null, status: 'draft' };
}

function cleanText(value: unknown, max: number, label: string, multiline: boolean): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof value !== 'string') return { ok: false, error: `Enter the ${label}.` };
  const text = value.trim();
  if (!text) return { ok: false, error: `Enter the ${label}.` };
  if (text.length > max) return { ok: false, error: `${label} is too long.` };
  if (!multiline && /[\r\n]/.test(text)) return { ok: false, error: `${label} must be one line.` };
  return { ok: true, value: text };
}

export function cleanUtcTimestamp(value: unknown): { ok: true; value: string | null } | { ok: false; error: string } {
  if (value === null || value === undefined) return { ok: true, value: null };
  if (typeof value !== 'string') return { ok: false, error: 'Use a UTC time like 2026-12-20T18:00:00Z.' };
  const text = value.trim();
  if (!text) return { ok: true, value: null };
  if (!UTC_TIME.test(text)) return { ok: false, error: 'Use a UTC time like 2026-12-20T18:00:00Z.' };
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return { ok: false, error: 'Use a UTC time like 2026-12-20T18:00:00Z.' };
  return { ok: true, value: date.toISOString() };
}

export function cleanQuestionStatus(value: unknown): QuestionStatus | null {
  return value === 'draft' || value === 'open' || value === 'closed' ? value : null;
}

export function cleanQuestionDraft(input: unknown): { ok: true; question: QuestionDraft } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Enter the question and all three choices.' };
  const row = input as Record<string, unknown>;
  if (!questionKey(row.id)) return { ok: false, error: 'Use a question id like 002.' };
  const prompt = cleanText(row.prompt, PROMPT_MAX, 'question', true);
  if (!prompt.ok) return prompt;
  const choiceA = cleanText(row.choiceA, CHOICE_MAX, 'choice A', false);
  if (!choiceA.ok) return choiceA;
  const choiceB = cleanText(row.choiceB, CHOICE_MAX, 'choice B', false);
  if (!choiceB.ok) return choiceB;
  const choiceC = cleanText(row.choiceC, CHOICE_MAX, 'choice C', false);
  if (!choiceC.ok) return choiceC;
  const status = cleanQuestionStatus(row.status);
  if (!status) return { ok: false, error: 'Status must be draft, open, or closed.' };
  const opensAt = cleanUtcTimestamp(row.opensAt);
  if (!opensAt.ok) return opensAt;
  const closesAt = cleanUtcTimestamp(row.closesAt);
  if (!closesAt.ok) return closesAt;
  if (opensAt.value && closesAt.value && closesAt.value < opensAt.value) {
    return { ok: false, error: 'Close time is before open time.' };
  }
  return {
    ok: true,
    question: {
      id: row.id,
      prompt: prompt.value,
      choiceA: choiceA.value,
      choiceB: choiceB.value,
      choiceC: choiceC.value,
      opensAt: opensAt.value,
      closesAt: closesAt.value,
      status,
    },
  };
}

export function questionWriteAllowed(existing: StoredQuestion | null, next: QuestionDraft): QuestionWrite {
  if (next.id === QUESTION_ID || existing?.id === QUESTION_ID || existing?.archived) {
    return { ok: false, error: 'Question #001 is archived.' };
  }
  if (existing && existing.id !== next.id) return { ok: false, error: 'Question id cannot change.' };
  if (existing && existing.voteCount !== 0) {
    const sameChoices = existing.prompt === next.prompt
      && existing.choiceA === next.choiceA
      && existing.choiceB === next.choiceB
      && existing.choiceC === next.choiceC;
    if (!sameChoices) return { ok: false, error: 'Choices stay fixed once a vote is recorded.' };
  }
  return { ok: true };
}

export function activationAllowed(question: { id: string; status: QuestionStatus } | null): QuestionWrite {
  if (!question || !questionKey(question.id)) return { ok: false, error: 'That question is not on record.' };
  if (question.status === 'draft') return { ok: false, error: 'A draft cannot be the active question.' };
  return { ok: true };
}

export function questionWindowFromRow(
  data: { opens_at?: unknown; closes_at?: unknown; status?: unknown; archived?: unknown } | null,
  mode: 'legacy' | 'status',
): QuestionWindow {
  if (!data) return { opensAt: null, closesAt: null, closed: false };
  const opensAt = typeof data.opens_at === 'string' ? data.opens_at : null;
  const closesAt = typeof data.closes_at === 'string' ? data.closes_at : null;
  if (mode === 'legacy') return { opensAt, closesAt, closed: questionIsClosed(closesAt) };
  const status = cleanQuestionStatus(data.status);
  const archived = data.archived === true;
  const opens = opensAt ? new Date(opensAt) : null;
  const notYet = Boolean(opens && !Number.isNaN(opens.getTime()) && !questionIsClosed(opensAt));
  const closed = archived || status !== 'open' || notYet || questionIsClosed(closesAt);
  return { opensAt, closesAt, closed, status, archived };
}

export function storedQuestionFromRow(row: unknown, voteCount: number): StoredQuestion | null {
  if (!row || typeof row !== 'object') return null;
  const record = row as Record<string, unknown>;
  if (!questionKey(record.id) || typeof record.prompt !== 'string') return null;
  const status = cleanQuestionStatus(record.status);
  if (!status) return null;
  const choiceA = typeof record.choice_a === 'string' ? record.choice_a : '';
  const choiceB = typeof record.choice_b === 'string' ? record.choice_b : '';
  const choiceC = typeof record.choice_c === 'string' ? record.choice_c : '';
  return {
    id: record.id,
    prompt: record.prompt,
    choiceA,
    choiceB,
    choiceC,
    opensAt: typeof record.opens_at === 'string' ? record.opens_at : null,
    closesAt: typeof record.closes_at === 'string' ? record.closes_at : null,
    status,
    archived: record.archived === true || record.id === QUESTION_ID,
    voteCount,
  };
}
