import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QuestionManager } from '../../components/steward/QuestionManager.tsx';
import { gateKind } from '../gate/policy.ts';
import { assertNoIdentity, formatQuestionDate, questionStatusMessage } from './question001.ts';
import {
  QUESTIONS_MIGRATION,
  QUESTIONS_NOT_CONNECTED,
  activationAllowed,
  cleanQuestionDraft,
  questionWindowFromRow,
  choiceLabel,
  questionWriteAllowed,
  resolveActiveId,
  schemaMissing,
  showActiveCard,
  type ManagedQuestion,
  type QuestionCatalogView,
} from './questions.ts';
import { BrewingHomeView } from '../../components/brew/BrewingHome.tsx';
import { QuestionBallot } from '../../components/brew/QuestionBallot.tsx';

const OPEN_002 = {
  id: '002',
  prompt: 'Which trail should 360° Brewing walk next?',
  choiceA: 'River',
  choiceB: 'Mesa',
  choiceC: 'Stay here',
  opensAt: '2026-12-20T18:00:00.000Z',
  closesAt: '2026-12-27T18:00:00.000Z',
  status: 'open' as const,
  archived: false,
  voteCount: 0,
};

test('a missing migration falls back to question 001 and a real pointer does not', () => {
  assert.deepEqual(resolveActiveId({ missing: true, id: '002' }), { id: '001', fallback: true });
  assert.deepEqual(resolveActiveId({ missing: false, id: null }), { id: '001', fallback: false });
  assert.deepEqual(resolveActiveId({ missing: false, id: '002' }), { id: '002', fallback: false });
  assert.equal(schemaMissing({ code: 'PGRST205', message: "Could not find the table 'public.consensus_active' in the schema cache" }), true);
  assert.equal(schemaMissing({ code: '42703', message: 'column consensus_questions.choice_a does not exist' }), true);
  assert.equal(schemaMissing({ message: 'permission denied' }), false);
  assert.equal(schemaMissing(null), false);
  assert.equal(showActiveCard({ id: '002', fallback: false }), true);
  assert.equal(showActiveCard({ id: '001', fallback: false }), false);
  assert.equal(showActiveCard({ id: '002', fallback: true }), false);
});

test('question 001 cannot be edited, and voted choices stay fixed', () => {
  const archived: ManagedQuestion = { ...OPEN_002, id: '001', archived: true, status: 'closed', voteCount: 4, active: false };
  assert.deepEqual(questionWriteAllowed(archived, { ...OPEN_002, id: '001' }), { ok: false, error: 'Question #001 is archived.' });
  assert.deepEqual(questionWriteAllowed(null, { ...OPEN_002, id: '001' }), { ok: false, error: 'Question #001 is archived.' });
  const voted = { ...OPEN_002, voteCount: 2 };
  assert.deepEqual(questionWriteAllowed(voted, { ...OPEN_002, prompt: 'A different question' }), { ok: false, error: 'Choices stay fixed once a vote is recorded.' });
  assert.deepEqual(questionWriteAllowed(voted, { ...OPEN_002, status: 'closed' }), { ok: true });
  assert.deepEqual(questionWriteAllowed({ ...OPEN_002, voteCount: null }, { ...OPEN_002, prompt: 'Changed' }), { ok: false, error: 'Choices stay fixed once a vote is recorded.' });
  assert.deepEqual(questionWriteAllowed(null, OPEN_002), { ok: true });
  assert.deepEqual(activationAllowed({ id: '001', status: 'closed' }), { ok: true });
  assert.deepEqual(activationAllowed({ id: '002', status: 'draft' }), { ok: false, error: 'A draft cannot be the active question.' });
  assert.equal(cleanQuestionDraft({ ...OPEN_002, id: '2' }).ok, false);
  assert.equal(cleanQuestionDraft({ ...OPEN_002, closesAt: '2026-12-01T18:00:00Z' }).ok, false);
  const cleaned = cleanQuestionDraft({ ...OPEN_002, opensAt: '', closesAt: null });
  assert.equal(cleaned.ok, true);
  if (cleaned.ok) assert.equal(cleaned.question.opensAt, null);
});

test('the close window treats an unmigrated row like question 001 and a closed status as closed', () => {
  const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const past = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  assert.equal(questionWindowFromRow({ opens_at: null, closes_at: future }, 'legacy').closed, false);
  assert.equal(questionWindowFromRow({ opens_at: null, closes_at: past }, 'legacy').closed, true);
  assert.equal(questionWindowFromRow({ status: 'closed', archived: true }, 'status').closed, true);
  assert.equal(questionWindowFromRow({ status: 'draft' }, 'status').closed, true);
  assert.equal(questionWindowFromRow({ status: 'open', closes_at: future }, 'status').closed, false);
  assert.equal(questionWindowFromRow({ status: 'open', closes_at: past }, 'status').closed, true);
  assert.equal(questionWindowFromRow({ status: 'open', archived: true }, 'status').closed, true);
  assert.equal(questionWindowFromRow({ status: 'open', opens_at: '2099-01-01T00:00:00.000Z' }, 'status').closed, true);
  assert.equal(questionWindowFromRow(null, 'status').closed, false);
  assert.match(questionStatusMessage({ opensAt: null, closesAt: null, closed: true, archived: true }), /archived/);
  assert.match(questionStatusMessage({ opensAt: null, closesAt: null, closed: true, status: 'draft' }), /draft/);
  assert.equal(questionStatusMessage({ opensAt: null, closesAt: future, closed: false }), `Voting closes ${formatQuestionDate(future)}`);
});

test('public question text has no identity fields', () => {
  const body = {
    id: '002',
    prompt: OPEN_002.prompt,
    status: 'open',
    archived: false,
    fallback: false,
    total: 0,
    options: [
      { option: 'A', label: 'River', count: 0, percent: 0 },
      { option: 'B', label: 'Mesa', count: 0, percent: 0 },
      { option: 'C', label: 'Stay here', count: 0, percent: 0 },
    ],
    closed: false,
    opens_at: OPEN_002.opensAt,
    closes_at: OPEN_002.closesAt,
    message: '',
  };
  assert.doesNotThrow(() => assertNoIdentity(body));
});

test('the migration keeps question 001 and its votes, and opens the id lock', () => {
  const sql = readFileSync(new URL(`../../supabase/migrations/${QUESTIONS_MIGRATION}`, import.meta.url), 'utf8');
  assert.match(sql, /drop constraint if exists consensus_questions_id/);
  assert.match(sql, /create table if not exists public\.consensus_active/);
  assert.match(sql, /status in \('draft', 'open', 'closed'\)/);
  assert.match(sql, /Outside review required first/);
  assert.match(sql, /question 001 is archived/);
  assert.match(sql, /consensus questions are not deleted/);
  assert.match(sql, /choices stay fixed once a vote is recorded/);
  assert.match(sql, /grant select, insert, update on table public\.consensus_questions to service_role/);
  assert.match(sql, /revoke all on table public\.consensus_questions from public, anon, authenticated, service_role/);
  assert.doesNotMatch(sql, /delete\s+from\s+public\.consensus_votes/i);
  assert.doesNotMatch(sql, /update\s+public\.consensus_votes/i);
  assert.doesNotMatch(sql, /prompt\s*=/);
  assert.doesNotMatch(sql, /grant\s+delete/i);
  assert.doesNotMatch(sql, /email|age_verifications|age_assertions|subject_id/);
  assert.equal(/\bproof\b|tamper-proof|\bSAFE\b|—/.test(sql), false);
});

test('steward question routes stay behind the account grant and voting stays on LinkedIn', () => {
  const route = readFileSync(new URL('../../app/api/steward/questions/route.ts', import.meta.url), 'utf8');
  const page = readFileSync(new URL('../../app/steward/page.tsx', import.meta.url), 'utf8');
  const vote = readFileSync(new URL('../../app/api/brew/q/[id]/vote/route.ts', import.meta.url), 'utf8');
  const store = readFileSync(new URL('./store.ts', import.meta.url), 'utf8');
  const catalog = readFileSync(new URL('./catalog.ts', import.meta.url), 'utf8');
  assert.match(route, /stewardReportAccess/);
  assert.match(route, /readStewardGrant/);
  assert.match(page, /Question #001/);
  assert.match(page, /Steward only/);
  assert.doesNotMatch(page, /No consensus questions yet/);
  assert.match(vote, /subjectIsVerified/);
  assert.match(vote, /acceptSuiteSession/);
  assert.match(store, /schemaMissing/);
  assert.match(store, /opens_at, closes_at/);
  assert.match(catalog, /consensus_active/);
  assert.doesNotMatch(route + page + vote + catalog, /email ===|user_metadata/);
  assert.doesNotMatch(catalog, /select\('subject_id|select\('\*'\)/);
  assert.equal(gateKind('/steward'), 'session');
  assert.equal(gateKind('/api/steward/questions'), 'session');
  assert.equal(gateKind('/api/brew/active'), 'open');
  assert.equal(gateKind('/brew/q/002'), 'open');
  assert.equal(gateKind('/brew/q/002/vote'), 'open');
  const copy = [
    route,
    page,
    vote,
    catalog,
    readFileSync(new URL('../../components/steward/QuestionManager.tsx', import.meta.url), 'utf8'),
    readFileSync(new URL('../../app/brewing/page.tsx', import.meta.url), 'utf8'),
    readFileSync(new URL('../../components/brew/BrewingHome.tsx', import.meta.url), 'utf8'),
    readFileSync(new URL('../../components/brew/QuestionBallot.tsx', import.meta.url), 'utf8'),
    readFileSync(new URL('../../app/brew/q/[id]/page.tsx', import.meta.url), 'utf8'),
    readFileSync(new URL('../../app/brew/q/001/page.tsx', import.meta.url), 'utf8'),
  ].join('\n');
  assert.match(copy, /Voting needs a LinkedIn sign-in/);
  assert.equal(/\bproof\b|tamper-proof|\bSAFE\b|—/.test(copy), false);
});

test('the steward form shows question 001 as archived and does not offer a rewrite', () => {
  const question: ManagedQuestion = {
    id: '001',
    prompt: 'Before any shared AI answer from 360° Brewing is released publicly, should it first be reviewed by outside auditors, or can the Steward release it as long as every step is permanently logged?',
    choiceA: 'Outside review required first',
    choiceB: 'Steward release with a permanent public log',
    choiceC: 'Abstain, record my presence only',
    opensAt: null,
    closesAt: '2026-12-08T02:52:47.000Z',
    status: 'closed',
    archived: true,
    voteCount: 4,
    active: false,
  };
  const catalog: QuestionCatalogView = {
    connected: true,
    activeId: '001',
    migration: QUESTIONS_MIGRATION,
    notice: null,
    retention: 'Votes stay on record. This form stores no name, email, or account id. No timer deletes a vote.',
    questions: [question, { ...OPEN_002, active: false }],
  };
  const html = renderToStaticMarkup(createElement(QuestionManager, {
    catalog,
    note: '',
    saving: false,
    onSave: () => undefined,
    onActivate: () => undefined,
  }));
  assert.match(html, /Question #001 is archived/);
  assert.match(html, /Use Question #001 on 360° Brewing/);
  assert.match(html, /Choice A/);
  assert.match(html, /Choice B/);
  assert.match(html, /Choice C/);
  assert.match(html, /#002 open/);
  assert.equal(html.includes('Save question'), false);
  assert.equal(/\bproof\b|tamper-proof|\bSAFE\b|—/.test(html), false);
  const offline = renderToStaticMarkup(createElement(QuestionManager, {
    catalog: { ...catalog, connected: false, notice: QUESTIONS_NOT_CONNECTED, questions: [question] },
    note: '',
    saving: false,
    onSave: () => undefined,
    onActivate: () => undefined,
  }));
  assert.match(offline, /The migration is not applied/);
  assert.match(offline, /disabled/);
});

const QUESTION_002 = {
  prompt: 'When an AI agent acts on a real business or hiring decision, what must be required before it runs?',
  message: 'Voting closes Jan 15, 2027',
  closed: false,
  total: 0,
  options: [
    { option: 'A' as const, label: 'A named human steward with Hold authority and a public record', count: 0, percent: 0 },
    { option: 'B' as const, label: 'Automated guardrails and logs without a human checkpoint', count: 0, percent: 0 },
    { option: 'C' as const, label: 'Abstain, record my presence only', count: 0, percent: 0 },
  ],
};

test('brewing links stack, and question 002 does not render as question 001', () => {
  const home = renderToStaticMarkup(createElement(BrewingHomeView, { id: '002', prompt: QUESTION_002.prompt }));
  assert.match(home, /flex-col/);
  assert.match(home, /href="\/brew\/q\/002"/);
  assert.match(home, /Open Question #002/);
  assert.match(home, /href="\/brew\/q\/001"/);
  assert.match(home, /Question #001 archive/);
  assert.match(home, /href="\/"/);
  assert.match(home, /Back to the map/);
  assert.equal(home.includes('Open Question #002Question #001 archive'), false);
  assert.doesNotMatch(home, /inline-flex/);
  const archivedOnly = renderToStaticMarkup(createElement(BrewingHomeView, { id: '001', prompt: 'Before any shared AI answer' }));
  assert.equal(archivedOnly.includes('Question #001 archive'), false);
  assert.match(archivedOnly, /Open Question #001/);

  const question = renderToStaticMarkup(createElement(QuestionBallot, { questionId: '002', place: 'question', initial: QUESTION_002 }));
  assert.match(question, /Question #002/);
  assert.equal(question.includes(QUESTION_002.prompt), true);
  assert.match(question, /A named human steward with Hold authority and a public record/);
  assert.match(question, /Automated guardrails and logs without a human checkpoint/);
  assert.match(question, /Abstain, record my presence only/);
  assert.match(question, /Voting closes Jan 15, 2027/);
  assert.match(question, /Voting needs a LinkedIn sign-in/);
  assert.match(question, /Verified votes: 0/);
  assert.match(question, /href="\/brew\/q\/002\/verify"/);
  assert.match(question, /href="\/brew\/q\/001"/);
  assert.match(question, /Back to 360° Brewing/);
  assert.doesNotMatch(question, /outside auditors/);
  assert.doesNotMatch(question, /Back to the question/);
  assert.equal(question.includes('Open Question #002Question #001 archive'), false);

  const vote = renderToStaticMarkup(createElement(QuestionBallot, { questionId: '002', place: 'vote', initial: QUESTION_002 }));
  assert.match(vote, /href="\/brew\/q\/002"/);
  assert.match(vote, /Back to the question/);
  assert.doesNotMatch(vote, /href="\/brew\/q\/001\/vote"/);

  const page = readFileSync(new URL('../../app/brew/q/[id]/page.tsx', import.meta.url), 'utf8');
  const votePage = readFileSync(new URL('../../app/brew/q/[id]/vote/page.tsx', import.meta.url), 'utf8');
  const archive = readFileSync(new URL('../../app/brew/q/001/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /questionId=\{question\.id\}/);
  assert.match(page, /readPublicQuestion/);
  assert.match(page, /from '@\/lib\/brew\/ballot'/);
  assert.doesNotMatch(page, /ballotInitial \} from '@\/components\/brew\/QuestionBallot'/);
  assert.doesNotMatch(page, /redirect\(['"]\/brew\/q\/001/);
  assert.match(votePage, /params\.id === QUESTION_ID\) notFound/);
  assert.match(votePage, /questionId=\{question\.id\}/);
  assert.match(archive, /readPublicResults/);
  assert.match(archive, /BackToMap/);
  assert.match(archive, /QUESTION_TITLE/);
  assert.equal(choiceLabel(QUESTION_002.options, 'A'), QUESTION_002.options[0].label);
  assert.equal(choiceLabel(QUESTION_002.options, 'B'), QUESTION_002.options[1].label);
  assert.notEqual(choiceLabel(QUESTION_002.options, 'A'), 'Outside review required first');
  const voteRoute = readFileSync(new URL('../../app/api/brew/q/[id]/vote/route.ts', import.meta.url), 'utf8');
  assert.match(voteRoute, /choiceLabel\(question\.options/);
  assert.equal(/\bproof\b|tamper-proof|\bSAFE\b|—/.test(home + question + vote), false);
});
