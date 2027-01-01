import { admin } from '../supabaseAdmin';
import { QUESTION_ID, closedQuestionMessage, publicTally, questionStatusMessage, voteOption, type PublicResults, type PublicTally, type QuestionWindow, type VoteOption } from './question001';
import { questionWindowFromRow, schemaMissing } from './questions';
import { newSalt, publicVoteRow } from './receipt';

export class QuestionClosedError extends Error {
  closesAt: string | null;
  constructor(closesAt?: string | null, message?: string) {
    super(message ?? closedQuestionMessage(closesAt));
    this.name = 'QuestionClosedError';
    this.closesAt = closesAt ?? null;
  }
}

function closedErrorMessage(error: { message?: string } | null | undefined): boolean {
  return /is closed/i.test(error?.message ?? '');
}

export async function readQuestionWindow(questionId = QUESTION_ID): Promise<QuestionWindow> {
  const modern = await admin()
    .from('consensus_questions')
    .select('opens_at, closes_at, status, archived')
    .eq('id', questionId)
    .maybeSingle();
  if (modern.error && schemaMissing(modern.error)) {
    const legacy = await admin()
      .from('consensus_questions')
      .select('opens_at, closes_at')
      .eq('id', questionId)
      .maybeSingle();
    if (legacy.error || !legacy.data) return { opensAt: null, closesAt: null, closed: false };
    return questionWindowFromRow(legacy.data, 'legacy');
  }
  if (modern.error || !modern.data) return { opensAt: null, closesAt: null, closed: false };
  return questionWindowFromRow(modern.data, 'status');
}

async function countsFromTallies(questionId = QUESTION_ID): Promise<Record<VoteOption, number> | null> {
  const { data, error } = await admin()
    .from('consensus_tallies')
    .select('option, count')
    .eq('question_id', questionId);
  if (error || !data || data.length === 0) return null;
  const totals: Record<VoteOption, number> = { A: 0, B: 0, C: 0 };
  for (const row of data) {
    const option = voteOption(row.option);
    const count = typeof row.count === 'number' ? row.count : Number(row.count);
    if (!option || !Number.isFinite(count) || count < 0) return null;
    totals[option] = count;
  }
  return totals;
}


async function counts(questionId = QUESTION_ID): Promise<Record<VoteOption, number>> {
  const totals: Record<VoteOption, number> = { A: 0, B: 0, C: 0 };
  const { data, error } = await admin().from('consensus_votes').select('option').eq('question_id', questionId);
  if (error) throw new Error('tally failed');
  for (const row of data ?? []) {
    const option = voteOption(row.option);
    if (option) totals[option] += 1;
  }
  return totals;
}

async function choiceLabels(questionId: string): Promise<{ option: VoteOption; label: string }[]> {
  const { data, error } = await admin()
    .from('consensus_questions')
    .select('choice_a, choice_b, choice_c')
    .eq('id', questionId)
    .maybeSingle();
  if (error || !data) throw new Error('tally failed');
  const choiceA = typeof data.choice_a === 'string' ? data.choice_a : '';
  const choiceB = typeof data.choice_b === 'string' ? data.choice_b : '';
  const choiceC = typeof data.choice_c === 'string' ? data.choice_c : '';
  if (!choiceA || !choiceB || !choiceC) throw new Error('tally failed');
  return [
    { option: 'A', label: choiceA },
    { option: 'B', label: choiceB },
    { option: 'C', label: choiceC },
  ];
}

export async function readPublicTally(questionId = QUESTION_ID): Promise<PublicTally> {
  const fromTallies = await countsFromTallies(questionId);
  const totals = fromTallies ?? await counts(questionId);
  if (questionId === QUESTION_ID) return publicTally(totals);
  return publicTally(totals, await choiceLabels(questionId));
}

export async function readPublicResults(questionId = QUESTION_ID): Promise<PublicResults> {
  const window = await readQuestionWindow(questionId);
  return {
    ...await readPublicTally(questionId),
    closed: window.closed,
    opens_at: window.opensAt,
    closes_at: window.closesAt,
    message: questionStatusMessage(window),
  };
}

export async function readOwnVote(subjectId: string, questionId = QUESTION_ID): Promise<VoteOption | null> {
  const { data, error } = await admin()
    .from('consensus_votes')
    .select('option')
    .eq('question_id', questionId)
    .eq('subject_id', subjectId)
    .maybeSingle();
  if (error) throw new Error('vote read failed');
  return voteOption(data?.option);
}

export async function subjectIsVerified(subjectId: string): Promise<boolean> {
  const { data, error } = await admin()
    .from('verified_suite_subjects')
    .select('subject_id, provider')
    .eq('subject_id', subjectId)
    .maybeSingle();
  if (error) throw new Error('subject read failed');
  if (!data) return false;
  return data.provider == null
    || data.provider === 'linkedin_oidc'
    || data.provider === 'google'
    || data.provider === 'x'
    || data.provider === 'twitter'
    || data.provider === 'facebook';
}

async function salt(questionId = QUESTION_ID): Promise<string> {
  const client = admin();
  const existing = await client.from('consensus_salts').select('salt').eq('question_id', questionId).maybeSingle();
  if (existing.error) throw new Error('salt read failed');
  if (existing.data?.salt) return existing.data.salt;
  const created = newSalt();
  const inserted = await client.from('consensus_salts').insert({ question_id: questionId, salt: created }).select('salt').maybeSingle();
  if (inserted.data?.salt) return inserted.data.salt;
  const again = await client.from('consensus_salts').select('salt').eq('question_id', questionId).maybeSingle();
  if (!again.data?.salt) throw new Error('salt read failed');
  return again.data.salt;
}

export async function recordVote(subjectId: string, option: VoteOption, questionId = QUESTION_ID): Promise<{ option: VoteOption; already: boolean }> {
  const prior = await readOwnVote(subjectId, questionId);
  if (prior) return { option: prior, already: true };
  const window = await readQuestionWindow(questionId);
  if (window.closed) throw new QuestionClosedError(window.closesAt, questionStatusMessage(window));
  const { error } = await admin().from('consensus_votes').insert({
    question_id: questionId,
    subject_id: subjectId,
    option,
  });
  if (error?.code === '23505') {
    const saved = await readOwnVote(subjectId, questionId);
    if (!saved) throw new Error('vote write failed');
    return { option: saved, already: true };
  }
  if (closedErrorMessage(error)) throw new QuestionClosedError(window.closesAt, questionStatusMessage(window));
  if (error) throw new Error('vote write failed');
  return { option, already: false };
}

export async function readVerification(questionId = QUESTION_ID): Promise<{ tally: PublicTally; votes: { at: string; option: VoteOption; receipt: string }[] }> {
  const tally = await readPublicTally(questionId);
  const { data, error } = await admin()
    .from('consensus_votes')
    .select('option, created_at, subject_id')
    .eq('question_id', questionId)
    .order('created_at', { ascending: true });
  if (error) throw new Error('log read failed');
  const rows = data ?? [];
  if (rows.length === 0) return { tally, votes: [] };
  const questionSalt = await salt(questionId);
  return {
    tally,
    votes: rows.flatMap(row => {
      const option = voteOption(row.option);
      if (!option || typeof row.subject_id !== 'string' || typeof row.created_at !== 'string') return [];
      return [publicVoteRow({ at: row.created_at, option, subjectId: row.subject_id }, questionSalt)];
    }),
  };
}

export async function readStewardQuestion(): Promise<{
  tally: PublicTally;
  votes: { at: string; option: VoteOption }[];
}> {
  const tally = await readPublicTally(QUESTION_ID);
  const { data, error } = await admin()
    .from('consensus_votes')
    .select('option, created_at')
    .eq('question_id', QUESTION_ID)
    .order('created_at', { ascending: true });
  if (error) throw new Error('log read failed');
  return {
    tally,
    votes: (data ?? []).flatMap(row => {
      const option = voteOption(row.option);
      return option && typeof row.created_at === 'string' ? [{ at: row.created_at, option }] : [];
    }),
  };
}
