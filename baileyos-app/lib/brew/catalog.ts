import { admin } from '../supabaseAdmin';
import { QUESTION_ID, QUESTION_PROMPT, type PublicResults } from './question001';
import { readPublicResults } from './store';
import {
  QUESTIONS_MIGRATION,
  QUESTIONS_NOT_CONNECTED,
  QUESTIONS_RETENTION,
  activationAllowed,
  cleanQuestionDraft,
  codeQuestion001,
  questionKey,
  questionWriteAllowed,
  resolveActiveId,
  schemaMissing,
  storedQuestionFromRow,
  type QuestionCatalogView,
  type QuestionDraft,
  type QuestionStatus,
  type StoredQuestion,
} from './questions';

const QUESTION_COLUMNS = 'id, prompt, choice_a, choice_b, choice_c, opens_at, closes_at, status, archived';

export type QuestionCatalog = QuestionCatalogView;

export type ActiveBrewQuestion = PublicResults & {
  id: string;
  prompt: string;
  status: QuestionStatus;
  archived: boolean;
  fallback: boolean;
};

type WriteResult = { ok: true; catalog: QuestionCatalogView } | { ok: false; status: number; error: string };

function activeView(question: { id: string; prompt: string; status: QuestionStatus; archived: boolean }, results: PublicResults, fallback: boolean): ActiveBrewQuestion {
  return {
    id: question.id,
    prompt: question.prompt,
    status: question.status,
    archived: question.archived,
    fallback,
    total: results.total,
    options: results.options,
    closed: results.closed,
    opens_at: results.opens_at,
    closes_at: results.closes_at,
    message: results.message,
  };
}

async function voteCounts(): Promise<Record<string, number>> {
  const { data, error } = await admin().from('consensus_votes').select('question_id');
  if (error) throw new Error('questions read failed');
  const counts: Record<string, number> = {};
  for (const row of data ?? []) {
    const id = typeof row.question_id === 'string' ? row.question_id : '';
    if (!questionKey(id)) continue;
    counts[id] = (counts[id] ?? 0) + 1;
  }
  return counts;
}

async function pointerId(): Promise<{ missing: boolean; id: unknown }> {
  const pointer = await admin().from('consensus_active').select('question_id').eq('singleton', 1).maybeSingle();
  if (pointer.error) {
    if (schemaMissing(pointer.error)) return { missing: true, id: null };
    throw new Error('question read failed');
  }
  return { missing: false, id: pointer.data?.question_id };
}

export async function readQuestionCatalog(): Promise<QuestionCatalogView> {
  const listed = await admin().from('consensus_questions').select(QUESTION_COLUMNS).order('id', { ascending: true });
  if (listed.error && schemaMissing(listed.error)) {
    const tally = await readPublicResults(QUESTION_ID).catch(() => null);
    const base = codeQuestion001();
    return {
      connected: false,
      activeId: QUESTION_ID,
      migration: QUESTIONS_MIGRATION,
      notice: QUESTIONS_NOT_CONNECTED,
      retention: QUESTIONS_RETENTION,
      questions: [{
        ...base,
        status: tally?.closed ? 'closed' : base.status,
        voteCount: tally ? tally.total : null,
        active: true,
      }],
    };
  }
  if (listed.error) throw new Error('questions read failed');
  const resolved = resolveActiveId(await pointerId());
  const counts = await voteCounts();
  const questions = (listed.data ?? []).flatMap(row => {
    const stored = storedQuestionFromRow(row, counts[typeof row.id === 'string' ? row.id : ''] ?? 0);
    return stored ? [{ ...stored, active: stored.id === resolved.id }] : [];
  });
  return {
    connected: !resolved.fallback,
    activeId: resolved.id,
    migration: QUESTIONS_MIGRATION,
    notice: resolved.fallback ? QUESTIONS_NOT_CONNECTED : null,
    retention: QUESTIONS_RETENTION,
    questions,
  };
}

async function requireConnected(): Promise<QuestionWriteResult | null> {
  const probe = await admin().from('consensus_questions').select('choice_a').limit(1);
  if (probe.error && schemaMissing(probe.error)) return { ok: false, status: 409, error: QUESTIONS_NOT_CONNECTED };
  if (probe.error) return { ok: false, status: 500, error: 'The questions could not be read.' };
  const pointer = await admin().from('consensus_active').select('question_id').limit(1);
  if (pointer.error && schemaMissing(pointer.error)) return { ok: false, status: 409, error: QUESTIONS_NOT_CONNECTED };
  if (pointer.error) return { ok: false, status: 500, error: 'The questions could not be read.' };
  return null;
}

type QuestionWriteResult = { ok: false; status: number; error: string };

async function loadStored(id: string): Promise<StoredQuestion | null> {
  const { data, error } = await admin().from('consensus_questions').select(QUESTION_COLUMNS).eq('id', id).maybeSingle();
  if (error) throw new Error('questions read failed');
  if (!data) return null;
  const counts = await voteCounts();
  return storedQuestionFromRow(data, counts[id] ?? 0);
}

function rowFromDraft(question: QuestionDraft) {
  return {
    id: question.id,
    prompt: question.prompt,
    choice_a: question.choiceA,
    choice_b: question.choiceB,
    choice_c: question.choiceC,
    opens_at: question.opensAt,
    closes_at: question.closesAt,
    status: question.status,
    archived: false,
  };
}

async function activate(id: string): Promise<QuestionWriteResult | null> {
  const existing = await loadStored(id);
  const allowed = activationAllowed(existing);
  if (!allowed.ok) return { ok: false, status: 400, error: allowed.error };
  const { error } = await admin().from('consensus_active').upsert(
    { singleton: 1, question_id: id },
    { onConflict: 'singleton' },
  );
  if (error) {
    if (schemaMissing(error)) return { ok: false, status: 409, error: QUESTIONS_NOT_CONNECTED };
    if (/question 001 is archived|choices stay fixed/i.test(error.message || '')) {
      return { ok: false, status: 409, error: 'Question #001 is archived.' };
    }
    return { ok: false, status: 500, error: 'The active question could not be saved.' };
  }
  return null;
}

export async function writeQuestionCatalog(input: unknown): Promise<WriteResult> {
  const blocked = await requireConnected();
  if (blocked) return blocked;
  if (!input || typeof input !== 'object') return { ok: false, status: 400, error: 'Enter the question and all three choices.' };
  const body = input as { action?: unknown; active?: unknown; id?: unknown; question?: unknown };
  if (body.action === 'activate') {
    if (!questionKey(body.id)) return { ok: false, status: 400, error: 'Use a question id like 002.' };
    const failed = await activate(body.id);
    if (failed) return failed;
    return { ok: true, catalog: await readQuestionCatalog() };
  }
  if (body.action !== 'save') return { ok: false, status: 400, error: 'Enter the question and all three choices.' };
  const cleaned = cleanQuestionDraft(body.question);
  if (!cleaned.ok) return { ok: false, status: 400, error: cleaned.error };
  if (body.active === true) {
    const activeCheck = activationAllowed({ id: cleaned.question.id, status: cleaned.question.status });
    if (!activeCheck.ok) return { ok: false, status: 400, error: activeCheck.error };
  }
  const existing = await loadStored(cleaned.question.id);
  const allowed = questionWriteAllowed(existing, cleaned.question);
  if (!allowed.ok) return { ok: false, status: 409, error: allowed.error };
  const written = existing
    ? await admin().from('consensus_questions').update(rowFromDraft(cleaned.question)).eq('id', cleaned.question.id).neq('id', QUESTION_ID)
    : await admin().from('consensus_questions').insert(rowFromDraft(cleaned.question));
  if (written.error) {
    if (schemaMissing(written.error)) return { ok: false, status: 409, error: QUESTIONS_NOT_CONNECTED };
    if (written.error.code === '23505') return { ok: false, status: 409, error: 'That question id already exists.' };
    const message = written.error.message || '';
    if (/question 001 is archived/i.test(message)) return { ok: false, status: 409, error: 'Question #001 is archived.' };
    if (/choices stay fixed/i.test(message)) return { ok: false, status: 409, error: 'Choices stay fixed once a vote is recorded.' };
    if (/close time is before open time/i.test(message)) return { ok: false, status: 400, error: 'Close time is before open time.' };
    return { ok: false, status: 500, error: 'The question could not be saved.' };
  }
  if (body.active === true) {
    const failed = await activate(cleaned.question.id);
    if (failed) return failed;
  }
  return { ok: true, catalog: await readQuestionCatalog() };
}

export async function readActiveBrewQuestion(): Promise<ActiveBrewQuestion> {
  const resolved = resolveActiveId(await pointerId());
  if (resolved.fallback) {
    const results = await readPublicResults(QUESTION_ID);
    const base = codeQuestion001();
    return activeView({ ...base, status: results.closed ? 'closed' : 'open' }, results, true);
  }
  const { data, error } = await admin().from('consensus_questions').select(QUESTION_COLUMNS).eq('id', resolved.id).maybeSingle();
  if (error && schemaMissing(error)) {
    const results = await readPublicResults(QUESTION_ID);
    const base = codeQuestion001();
    return activeView({ ...base, status: results.closed ? 'closed' : 'open' }, results, true);
  }
  if (error) throw new Error('question read failed');
  const stored = data ? storedQuestionFromRow(data, 0) : null;
  if (!stored || stored.status === 'draft') {
    const results = await readPublicResults(QUESTION_ID);
    return activeView({ id: QUESTION_ID, prompt: QUESTION_PROMPT, status: results.closed ? 'closed' : 'open', archived: false }, results, false);
  }
  const results = await readPublicResults(stored.id);
  return activeView(stored, results, false);
}

export async function readPublicQuestion(id: string): Promise<ActiveBrewQuestion | null> {
  if (!questionKey(id) || id === QUESTION_ID) return null;
  const { data, error } = await admin().from('consensus_questions').select(QUESTION_COLUMNS).eq('id', id).maybeSingle();
  if (error) {
    if (schemaMissing(error)) return null;
    throw new Error('question read failed');
  }
  const stored = data ? storedQuestionFromRow(data, 0) : null;
  if (!stored || stored.status === 'draft') return null;
  const results = await readPublicResults(stored.id);
  return activeView(stored, results, false);
}

