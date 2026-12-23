import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { gateOutcome } from '../gate/policy.ts';
import {
  appendDictationTranscript,
  applyFlagSuggestion,
  inspectTypedText,
  levenshtein,
  reviewStatus,
  soundex,
  TYPE_CHECK_DICTIONARY,
} from './typeCheck.ts';

const ROOT = new URL('../../', import.meta.url);

function kinds(text: string) {
  return inspectTypedText(text).flags.map((flag) => flag.kind);
}

function spans(text: string, kind: string) {
  return inspectTypedText(text).flags.filter((flag) => flag.kind === kind).map((flag) => flag.span);
}

test('repeated adjacent words are flagged and a single word is left alone', () => {
  assert.deepEqual(spans('please type type the command', 'repeated-word'), ['type type']);
  assert.deepEqual(spans('send the the file', 'repeated-word'), ['the the']);
  assert.deepEqual(spans('this is is ready', 'repeated-word'), ['is is']);
  assert.deepEqual(spans('send it to to the desk', 'repeated-word'), ['to to']);
  assert.deepEqual(spans('The The file is open', 'repeated-word'), ['The The']);
  assert.equal(inspectTypedText('please type the command').flags.some((flag) => flag.kind === 'repeated-word'), false);
  const repeated = inspectTypedText('send the the file').flags.find((flag) => flag.kind === 'repeated-word');
  assert.ok(repeated);
  assert.equal(applyFlagSuggestion('send the the file', repeated!, repeated!.suggestions[0]), 'send the file');
});

test('adjacent article collisions keep the second article', () => {
  assert.deepEqual(spans('a an excuse', 'article-collision'), ['a an']);
  assert.deepEqual(spans('an a apple', 'article-collision'), ['an a']);
  assert.deepEqual(spans('need a a cable', 'repeated-word'), ['a a']);
  assert.deepEqual(spans('need an an adapter', 'repeated-word'), ['an an']);
  const mixed = inspectTypedText('a an excuse').flags.find((flag) => flag.kind === 'article-collision');
  assert.ok(mixed);
  assert.equal(mixed?.suggestions[0], 'an');
  assert.equal(applyFlagSuggestion('a an excuse', mixed!, mixed!.suggestions[0]), 'an excuse');
  const flipped = inspectTypedText('use an a cable').flags.find((flag) => flag.kind === 'article-collision');
  assert.equal(applyFlagSuggestion('use an a cable', flipped!, flipped!.suggestions[0]), 'use a cable');
  assert.equal(inspectTypedText('use an excuse').flags.some((flag) => flag.kind === 'article-collision'), false);
});

test('and drop it is flagged as Anthropic across case and punctuation', () => {
  const terms = TYPE_CHECK_DICTIONARY.map((entry) => entry.term);
  assert.ok(terms.includes('Anthropic'));
  const plain = inspectTypedText('and drop it').flags.find((flag) => flag.suggestions[0] === 'Anthropic');
  assert.ok(plain);
  assert.equal(plain?.span.toLowerCase(), 'and drop it');
  assert.equal(applyFlagSuggestion('and drop it', plain!, 'Anthropic'), 'Anthropic');
  const mixed = inspectTypedText('Ask And Drop It to review the prompt.').flags.find((flag) => flag.suggestions[0] === 'Anthropic');
  assert.ok(mixed);
  assert.equal(applyFlagSuggestion('Ask And Drop It to review the prompt.', mixed!, 'Anthropic'), 'Ask Anthropic to review the prompt.');
  const punctuated = inspectTypedText('call and, drop it.').flags.find((flag) => flag.suggestions[0] === 'Anthropic');
  assert.ok(punctuated);
  assert.equal(applyFlagSuggestion('call and, drop it.', punctuated!, 'Anthropic'), 'call Anthropic.');
  assert.equal(inspectTypedText('drop it on the desk').flags.some((flag) => flag.suggestions[0] === 'Anthropic'), false);
  assert.equal(inspectTypedText('Open Anthropic and GitHub.').flags.some((flag) => flag.suggestions[0] === 'Anthropic'), false);
});

test('the inspectable dictionary suggests project terms for likely mishearings', () => {
  const terms = TYPE_CHECK_DICTIONARY.map((entry) => entry.term);
  for (const term of ['Grok Bot', 'BaileyOS', 'Landing Stone', 'Data Nest', 'Supabase', 'Vercel', 'GitHub', 'TypeScript', 'SQL', 'API', 'pull request', 'type check', 'Anthropic']) {
    assert.ok(terms.includes(term), term);
  }
  const grok = inspectTypedText('ask croc bot to open the repo').flags.find((flag) => flag.kind === 'dictionary');
  assert.ok(grok);
  assert.equal(grok?.suggestions[0], 'Grok Bot');
  assert.ok(terms.includes('Anthropic'));
  const vercel = inspectTypedText('deploy on versel tonight').flags.find((flag) => flag.span.toLowerCase() === 'versel');
  assert.equal(vercel?.suggestions[0], 'Vercel');
  const sql = inspectTypedText('run the sequel query').flags.find((flag) => flag.kind === 'dictionary');
  assert.equal(sql?.suggestions[0], 'SQL');
  const api = inspectTypedText('call the a p i next').flags.find((flag) => flag.span.toLowerCase() === 'a p i');
  assert.equal(api?.suggestions[0], 'API');
  const letters = inspectTypedText('run the s q l query').flags.find((flag) => flag.span.toLowerCase() === 's q l');
  assert.equal(letters?.suggestions[0], 'SQL');
  assert.equal(inspectTypedText('Open BaileyOS and GitHub.').flags.some((flag) => flag.kind === 'dictionary'), false);
  assert.equal(inspectTypedText('edit typeCheck.ts').flags.some((flag) => flag.kind === 'dictionary'), false);
  assert.equal(
    inspectTypedText('please type the command for Grok Bot on versel').flags.some((flag) => flag.span.toLowerCase().includes('grok bot on')),
    false,
  );
});

test('long unpunctuated run-on blocks are flagged', () => {
  const runOn = 'please open the landing stone cockpit and then paste the dictated notes into the type check page before anyone sends them onward to a model or a command line today';
  assert.ok(runOn.split(/\s+/).length >= 24);
  assert.equal(kinds(runOn).includes('run-on'), true);
  assert.equal(kinds('Please open the cockpit. Then paste the notes.').includes('run-on'), false);
});

test('redacted tokens and broken code or path tokens are flagged', () => {
  assert.equal(kinds('the **** value is missing').includes('redacted'), true);
  assert.equal(kinds('heard [inaudible] after the name').includes('redacted'), true);
  assert.equal(kinds('open https:/example.com/path').includes('broken-token'), true);
  assert.equal(kinds('edit lib/ landing-stone/typeCheck.ts').includes('broken-token'), true);
  assert.equal(kinds('run `npm test').includes('broken-token'), true);
});

test('ambiguous short commands and unmatched quotes or brackets are flagged', () => {
  assert.equal(kinds('delete').includes('ambiguous-command'), true);
  assert.equal(kinds('do it').includes('ambiguous-command'), true);
  assert.equal(kinds('Delete the unused preview branch after the owner reviews it.').includes('ambiguous-command'), false);
  assert.equal(kinds('open (landing stone').includes('unmatched-delimiter'), true);
  assert.equal(kinds('say "confirm text').includes('unmatched-delimiter'), true);
  assert.equal(kinds('open (landing stone)').includes('unmatched-delimiter'), false);
});

test('the checker never rewrites text until a person applies a suggestion', () => {
  const original = 'please type type versel';
  const report = inspectTypedText(original);
  assert.equal(report.text, original);
  const repeat = report.flags.find((flag) => flag.kind === 'repeated-word');
  assert.ok(repeat);
  assert.equal(applyFlagSuggestion(original, repeat!, 'type'), 'please type versel');
  assert.equal(applyFlagSuggestion('changed text', repeat!, 'type'), 'changed text');
});

test('review status stays factual and never uses banned certainty words', () => {
  const flags = inspectTypedText('type type').flags;
  assert.equal(reviewStatus({ text: '', flags: [], keptIds: [], confirmed: false }), 'EMPTY');
  assert.equal(reviewStatus({ text: 'type type', flags, keptIds: [], confirmed: false }), 'NEEDS REVIEW');
  assert.equal(reviewStatus({ text: 'type type', flags, keptIds: flags.map((flag) => flag.id), confirmed: false }), 'READY TO CONFIRM');
  assert.equal(reviewStatus({ text: 'type type', flags, keptIds: flags.map((flag) => flag.id), confirmed: true }), 'CONFIRMED BY HUMAN');
  const src = readFileSync(new URL('./typeCheck.ts', import.meta.url), 'utf8')
    + readFileSync(new URL('../../app/landing-stone/type-check/page.tsx', import.meta.url), 'utf8');
  assert.equal(/\bSAFE\b/.test(src), false);
  assert.equal(/\bGO\b/.test(src), false);
  assert.equal(src.toLowerCase().includes('proof'), false);
  assert.equal(/tamper-proof/i.test(src), false);
});

test('helpers stay deterministic', () => {
  assert.equal(levenshtein('versel', 'vercel'), 1);
  assert.equal(soundex('Vercel'), soundex('Versel'));
});

test('dictation appends to the latest typed text', () => {
  assert.equal(appendDictationTranscript('', 'open the cockpit'), 'open the cockpit');
  assert.equal(appendDictationTranscript('please type', 'the command'), 'please type the command');
  assert.equal(appendDictationTranscript('please type ', 'the command'), 'please type the command');
  assert.equal(appendDictationTranscript('manual edit while listening', 'and drop it'), 'manual edit while listening and drop it');
  const page = readFileSync(new URL('app/landing-stone/type-check/page.tsx', ROOT), 'utf8');
  assert.match(page, /appendDictationTranscript/);
  assert.match(page, /setText\(\(current\)/);
  assert.equal(page.includes('replaceText(text ?'), false);
  assert.equal(page.includes('text.trim()} ${piece}'), false);
});

test('the type-check page is gated, linked, and client-side', () => {
  const page = readFileSync(new URL('app/landing-stone/type-check/page.tsx', ROOT), 'utf8');
  const cockpit = readFileSync(new URL('app/landing-stone/cockpit/page.tsx', ROOT), 'utf8');
  const landing = readFileSync(new URL('public/landing-stone/index.html', ROOT), 'utf8');
  const prototype = readFileSync(new URL('public/landing-stone/prototype.html', ROOT), 'utf8');
  const nest = readFileSync(new URL('components/data-nest/DataNestApp.tsx', ROOT), 'utf8');
  assert.match(page, /Confirm text/);
  assert.match(page, /Keep as-is/);
  assert.match(page, /Copy/);
  assert.match(page, /NEEDS REVIEW|reviewStatus/);
  assert.match(page, /href="\/landing-stone\/cockpit"/);
  assert.match(page, /href="\/landing-stone\/prototype"/);
  assert.match(page, /href="\/landing-stone"/);
  assert.match(page, /href="\/data-nest"/);
  assert.match(cockpit, /href="\/landing-stone\/type-check"/);
  assert.match(landing, /\/landing-stone\/type-check/);
  assert.match(prototype, /\/landing-stone\/type-check/);
  assert.match(nest, /\/landing-stone\/type-check/);
  assert.equal(page.includes('fetch('), false);
  assert.equal(page.includes('api/oracle'), false);
  const signedOut = gateOutcome({ pathname: '/landing-stone/type-check', hasSession: false, oasisMatches: false });
  assert.equal(signedOut.action, 'redirect');
  assert.equal(gateOutcome({ pathname: '/landing-stone/type-check', hasSession: true, oasisMatches: false }).action, 'allow');
});
