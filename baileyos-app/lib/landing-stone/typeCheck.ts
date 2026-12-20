/**
 * Deterministic pre-flight checker for dictated or pasted text.
 * No network, no model, and no silent rewrite. Every change waits for a person.
 */

export type TypeCheckKind =
  | 'repeated-word'
  | 'article-collision'
  | 'dictionary'
  | 'run-on'
  | 'redacted'
  | 'broken-token'
  | 'ambiguous-command'
  | 'unmatched-delimiter';

export type DictionaryEntry = {
  term: string;
  aliases: string[];
};

export type TypeCheckFlag = {
  id: string;
  kind: TypeCheckKind;
  start: number;
  end: number;
  span: string;
  reason: string;
  suggestions: string[];
};

export type TypeCheckReport = {
  text: string;
  flags: TypeCheckFlag[];
  dictionary: readonly DictionaryEntry[];
};

export const TYPE_CHECK_DICTIONARY: readonly DictionaryEntry[] = [
  { term: 'Grok Bot', aliases: ['grokbot', 'grock bot', 'croc bot', 'crock bot', 'grok bought', 'grok but', 'crocbot'] },
  { term: 'BaileyOS', aliases: ['bailey os', 'bailey o s', 'bayley os', 'bailey oh ess', 'baileyoss', 'baylios'] },
  { term: 'Landing Stone', aliases: ['landingstone', 'landing stun', 'landing stoned', 'landing stones'] },
  { term: 'Data Nest', aliases: ['datanest', 'data nestt', 'data next', 'datanestt'] },
  { term: 'Supabase', aliases: ['super base', 'supa base', 'soup a base', 'soupa base', 'superbase', 'supabass'] },
  { term: 'Vercel', aliases: ['versel', 'versal', 'ver cell', 'versaille', 'versall', 'versul'] },
  { term: 'GitHub', aliases: ['git hub', 'get hub', 'gitub', 'githib'] },
  { term: 'TypeScript', aliases: ['type script', 'types script', 'typescriptt', 'type scripts'] },
  { term: 'SQL', aliases: ['sequel', 's q l', 'es queue el', 'ess cue el', 'seekel'] },
  { term: 'API', aliases: ['a p i', 'a pie', 'a.p.i.', 'ay pee eye'] },
  { term: 'pull request', aliases: ['pool request', 'pull requests', 'pull reqwest'] },
  { term: 'type check', aliases: ['typecheck', 'type cheque', 'type czech', 'type chick'] },
  { term: 'Anthropic', aliases: ['and drop it', 'and dropit', 'anthropick', 'an thropic'] },
];

const ARTICLES = new Set(['a', 'an']);

const COMMON_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'to', 'of', 'in', 'on', 'for', 'is', 'it', 'be', 'as', 'at',
  'by', 'we', 'you', 'i', 'me', 'my', 'our', 'this', 'that', 'with', 'from', 'not', 'are',
  'was', 'were', 'have', 'has', 'had', 'do', 'does', 'did', 'but', 'if', 'so', 'no', 'yes',
  'ok', 'okay', 'go', 'run', 'stop', 'send', 'type', 'check', 'data', 'next', 'stone',
  'landing', 'pull', 'request', 'script', 'base', 'hub', 'git', 'get', 'cell', 'bot',
]);

const SHORT_COMMANDS = new Set([
  'go', 'do it', 'yes', 'no', 'ok', 'okay', 'run', 'stop', 'delete', 'send', 'start',
  'cancel', 'confirm', 'execute', 'deploy', 'merge', 'push', 'pull', 'ship it', 'do that',
  'fix it', 'make it', 'run it', 'send it',
]);

const RUN_ON_WORDS = 24;
const RUN_ON_CHARS = 160;

type WordToken = { text: string; start: number; end: number; key: string };

function flagId(kind: TypeCheckKind, start: number, end: number, span: string): string {
  return `${kind}:${start}:${end}:${span}`;
}

function makeFlag(
  kind: TypeCheckKind,
  text: string,
  start: number,
  end: number,
  reason: string,
  suggestions: string[] = [],
): TypeCheckFlag {
  const span = text.slice(start, end);
  return { id: flagId(kind, start, end, span), kind, start, end, span, reason, suggestions };
}

export function normalizeKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function compactKey(value: string): string {
  return normalizeKey(value).replace(/\s+/g, '');
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let last = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const next = a[i - 1] === b[j - 1] ? last : Math.min(last, prev[j], prev[j - 1]) + 1;
      last = prev[j];
      prev[j] = next;
    }
  }
  return prev[b.length];
}

export function soundex(value: string): string {
  const letters = compactKey(value).toUpperCase().replace(/[^A-Z]/g, '');
  if (!letters) return '';
  const map: Record<string, string> = {
    B: '1', F: '1', P: '1', V: '1',
    C: '2', G: '2', J: '2', K: '2', Q: '2', S: '2', X: '2', Z: '2',
    D: '3', T: '3',
    L: '4',
    M: '5', N: '5',
    R: '6',
  };
  let out = letters[0];
  let prev = map[letters[0]] || '';
  for (let i = 1; i < letters.length && out.length < 4; i += 1) {
    const code = map[letters[i]] || '';
    if (code && code !== prev) out += code;
    if (letters[i] !== 'H' && letters[i] !== 'W') prev = code;
  }
  return (out + '000').slice(0, 4);
}

function tokenizeWords(text: string): WordToken[] {
  const tokens: WordToken[] = [];
  const re = /[A-Za-z0-9]+(?:'[A-Za-z0-9]+)?/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    tokens.push({
      text: match[0],
      start: match.index,
      end: match.index + match[0].length,
      key: match[0].toLowerCase(),
    });
  }
  return tokens;
}

function alreadyCanonical(span: string, term: string): boolean {
  return compactKey(span) === compactKey(term) && normalizeKey(span) === normalizeKey(term);
}

function looksLikeCodeOrPath(span: string): boolean {
  return /[\\/]/.test(span) || /\.[A-Za-z0-9]{1,8}$/.test(span.trim());
}

function dictionaryHit(span: string): { term: string; why: string } | null {
  const key = normalizeKey(span);
  const compact = compactKey(span);
  if (!key || looksLikeCodeOrPath(span)) return null;

  for (const entry of TYPE_CHECK_DICTIONARY) {
    const termKey = normalizeKey(entry.term);
    const termCompact = compactKey(entry.term);
    if (alreadyCanonical(span, entry.term)) return null;
    if (entry.aliases.some((alias) => normalizeKey(alias) === key || compactKey(alias) === compact)) {
      return { term: entry.term, why: `This looks like a mishearing of “${entry.term}”.` };
    }
    if (compact === termCompact && key !== termKey) {
      return { term: entry.term, why: `This is close to the dictionary term “${entry.term}”.` };
    }
  }

  if (COMMON_WORDS.has(key) || compact.length < 4) return null;

  let best: { term: string; score: number; why: string } | null = null;
  const spanWords = key.split(' ').filter(Boolean).length;
  for (const entry of TYPE_CHECK_DICTIONARY) {
    const termCompact = compactKey(entry.term);
    const termWords = normalizeKey(entry.term).split(' ').filter(Boolean).length;
    if (termCompact.length < 4) continue;
    if (spanWords !== termWords && Math.abs(compact.length - termCompact.length) > 1) continue;
    const distance = levenshtein(compact, termCompact);
    const limit = termCompact.length <= 6 ? 1 : 2;
    const phonetic = soundex(compact) === soundex(termCompact) && compact[0] === termCompact[0];
    const close = distance > 0 && distance <= limit;
    const nearPhonetic = phonetic && distance > 0 && distance <= 3 && Math.abs(compact.length - termCompact.length) <= 2;
    if (!close && !nearPhonetic) continue;
    const score = distance + (nearPhonetic ? 0 : 1);
    if (!best || score < best.score) {
      best = {
        term: entry.term,
        score,
        why: nearPhonetic && !close
          ? `This sounds like “${entry.term}” in the project dictionary.`
          : `This is a near match for “${entry.term}” in the project dictionary.`,
      };
    }
  }
  return best ? { term: best.term, why: best.why } : null;
}

function adjacentGap(text: string, prev: WordToken, current: WordToken): string {
  return text.slice(prev.end, current.start);
}

function consecutiveTokens(text: string, prev: WordToken, current: WordToken): boolean {
  return /^[\s,;:'"()\-]*$/.test(adjacentGap(text, prev, current));
}

function collectRepeatedWords(text: string, tokens: WordToken[]): TypeCheckFlag[] {
  const flags: TypeCheckFlag[] = [];
  for (let i = 1; i < tokens.length; i += 1) {
    const prev = tokens[i - 1];
    const current = tokens[i];
    if (prev.key !== current.key) continue;
    if (!consecutiveTokens(text, prev, current)) continue;
    flags.push(makeFlag(
      'repeated-word',
      text,
      prev.start,
      current.end,
      `The word “${current.text}” is repeated next to itself. Speech-to-text often doubles a word.`,
      [current.text],
    ));
  }
  return flags;
}

function articleSuggestion(first: WordToken, second: WordToken): string {
  const kept = second.key;
  if (first.text[0] && first.text[0] === first.text[0].toUpperCase() && first.text[0] !== first.text[0].toLowerCase()) {
    return kept[0].toUpperCase() + kept.slice(1);
  }
  return kept;
}

function collectArticleCollisions(text: string, tokens: WordToken[]): TypeCheckFlag[] {
  const flags: TypeCheckFlag[] = [];
  for (let i = 1; i < tokens.length; i += 1) {
    const prev = tokens[i - 1];
    const current = tokens[i];
    if (!ARTICLES.has(prev.key) || !ARTICLES.has(current.key)) continue;
    if (prev.key === current.key) continue;
    if (!consecutiveTokens(text, prev, current)) continue;
    const suggestion = articleSuggestion(prev, current);
    flags.push(makeFlag(
      'article-collision',
      text,
      prev.start,
      current.end,
      `The articles “${prev.text}” and “${current.text}” sit next to each other. Speech-to-text often leaves both.`,
      [suggestion],
    ));
  }
  return flags;
}

function collectVendorMishearings(text: string, tokens: WordToken[]): TypeCheckFlag[] {
  const flags: TypeCheckFlag[] = [];
  for (let i = 0; i + 2 < tokens.length; i += 1) {
    const first = tokens[i];
    const second = tokens[i + 1];
    const third = tokens[i + 2];
    if (first.key !== 'and' || second.key !== 'drop' || third.key !== 'it') continue;
    if (!consecutiveTokens(text, first, second) || !consecutiveTokens(text, second, third)) continue;
    flags.push(makeFlag(
      'dictionary',
      text,
      first.start,
      third.end,
      'This looks like a mishearing of “Anthropic”. Speech-to-text can turn that vendor name into “and drop it”.',
      ['Anthropic'],
    ));
  }
  return flags;
}

function collectDictionary(text: string, tokens: WordToken[]): TypeCheckFlag[] {
  const flags: TypeCheckFlag[] = [];
  const taken = new Set<string>();

  const consider = (start: number, end: number) => {
    const span = text.slice(start, end);
    const before = text[start - 1] || '';
    const after = text.slice(end, end + 12);
    if (/[\\/]/.test(before) || /^\.[A-Za-z0-9]{1,8}\b/.test(after) || looksLikeCodeOrPath(span)) return;
    const hit = dictionaryHit(span);
    if (!hit) return;
    const id = `${start}:${end}`;
    if (taken.has(id)) return;
    taken.add(id);
    flags.push(makeFlag('dictionary', text, start, end, hit.why, [hit.term]));
  };

  for (let n = 4; n >= 1; n -= 1) {
    for (let i = 0; i + n <= tokens.length; i += 1) {
      let spaced = true;
      for (let k = 0; k < n - 1; k += 1) {
        const between = text.slice(tokens[i + k].end, tokens[i + k + 1].start);
        if (!/^[\s./,'’"():;-]*$/.test(between)) spaced = false;
      }
      if (!spaced) continue;
      consider(tokens[i].start, tokens[i + n - 1].end);
    }
  }

  const compactJoin = /[A-Za-z]{6,}/g;
  let match: RegExpExecArray | null;
  while ((match = compactJoin.exec(text))) {
    consider(match.index, match.index + match[0].length);
  }

  return flags.filter((flag, index, all) => {
    return !all.some((other, otherIndex) => (
      otherIndex !== index
      && other.start <= flag.start
      && other.end >= flag.end
      && (other.end - other.start) > (flag.end - flag.start)
    ));
  });
}

function collectRunOns(text: string): TypeCheckFlag[] {
  const flags: TypeCheckFlag[] = [];
  const re = /[^.!?;\n]+/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    const span = match[0];
    const words = span.trim().split(/\s+/).filter(Boolean);
    if (words.length < RUN_ON_WORDS && !(span.trim().length >= RUN_ON_CHARS && words.length >= 16)) continue;
    const start = match.index + (span.length - span.trimStart().length);
    const end = match.index + span.trimEnd().length;
    flags.push(makeFlag(
      'run-on',
      text,
      start,
      end,
      'This stretch has no sentence punctuation. Speech-to-text often leaves a long run-on block.',
      [],
    ));
  }
  return flags;
}

function collectRedacted(text: string): TypeCheckFlag[] {
  const flags: TypeCheckFlag[] = [];
  const patterns = [
    /\*{2,}/g,
    /\b[\w]*\*{2,}[\w]*\b/g,
    /\[(?:inaudible|unclear|redacted|bleep|muted|silence)\]/gi,
    /\((?:inaudible|unclear|redacted|bleep|muted)\)/gi,
  ];
  for (const re of patterns) {
    let match: RegExpExecArray | null;
    while ((match = re.exec(text))) {
      flags.push(makeFlag(
        'redacted',
        text,
        match.index,
        match.index + match[0].length,
        'This looks like a redacted or masked speech-to-text token. The original word is missing.',
        [],
      ));
    }
  }
  return uniqueFlags(flags);
}

function collectBrokenTokens(text: string): TypeCheckFlag[] {
  const flags: TypeCheckFlag[] = [];
  const patterns: Array<{ re: RegExp; reason: string }> = [
    { re: /https?:\/(?!\/)[^\s]*/gi, reason: 'This URL is missing a slash after http: or https:.' },
    { re: /(?:[A-Za-z]:)?(?:\.{0,2}[\\/])?(?:[\w.-]+[\\/]\s+|\s+[\\/][\w.-]+)[\w./\\-]*/g, reason: 'This path or code token looks broken by a stray space.' },
    { re: /`[^`\n]*$/g, reason: 'A code backtick is opened and not closed.' },
    { re: /\b[\w.-]+\/\s+[\w./-]+/g, reason: 'This path token is split by a space after a slash.' },
  ];
  for (const { re, reason } of patterns) {
    let match: RegExpExecArray | null;
    while ((match = re.exec(text))) {
      flags.push(makeFlag('broken-token', text, match.index, match.index + match[0].length, reason, []));
    }
  }
  const ticks = [...text.matchAll(/`/g)];
  if (ticks.length % 2 === 1 && ticks[0]) {
    const last = ticks[ticks.length - 1];
    flags.push(makeFlag(
      'broken-token',
      text,
      last.index ?? 0,
      (last.index ?? 0) + 1,
      'A code backtick is unmatched.',
      [],
    ));
  }
  return uniqueFlags(flags);
}

function collectAmbiguous(text: string): TypeCheckFlag[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const key = normalizeKey(trimmed);
  if (!SHORT_COMMANDS.has(key)) return [];
  const start = text.indexOf(trimmed);
  return [makeFlag(
    'ambiguous-command',
    text,
    start,
    start + trimmed.length,
    'This is a short command with more than one possible meaning. Say what it should act on before sending it.',
    [],
  )];
}

function collectUnmatched(text: string): TypeCheckFlag[] {
  const flags: TypeCheckFlag[] = [];
  const pairs: Array<[string, string, string]> = [
    ['(', ')', 'parentheses'],
    ['[', ']', 'square brackets'],
    ['{', '}', 'braces'],
  ];
  for (const [open, close, name] of pairs) {
    let depth = 0;
    let firstOpen = -1;
    for (let i = 0; i < text.length; i += 1) {
      if (text[i] === open) {
        if (depth === 0) firstOpen = i;
        depth += 1;
      } else if (text[i] === close) {
        depth -= 1;
        if (depth < 0) {
          flags.push(makeFlag('unmatched-delimiter', text, i, i + 1, `This closing ${name.slice(0, -1)} has no opener.`, []));
          depth = 0;
        }
      }
    }
    if (depth > 0 && firstOpen >= 0) {
      flags.push(makeFlag('unmatched-delimiter', text, firstOpen, firstOpen + 1, `These ${name} are not closed.`, []));
    }
  }

  for (const quote of ['"', "'"] as const) {
    let count = 0;
    let first = -1;
    for (let i = 0; i < text.length; i += 1) {
      if (text[i] !== quote) continue;
      if (quote === "'" && i > 0 && /[A-Za-z]/.test(text[i - 1]) && /[A-Za-z]/.test(text[i + 1] || '')) continue;
      count += 1;
      if (first < 0) first = i;
    }
    if (count % 2 === 1 && first >= 0) {
      flags.push(makeFlag(
        'unmatched-delimiter',
        text,
        first,
        first + 1,
        `A ${quote === '"' ? 'double' : 'single'} quote is unmatched.`,
        [],
      ));
    }
  }
  return flags;
}

function uniqueFlags(flags: TypeCheckFlag[]): TypeCheckFlag[] {
  const seen = new Set<string>();
  return flags.filter((flag) => {
    if (seen.has(flag.id)) return false;
    seen.add(flag.id);
    return true;
  });
}

function sortFlags(flags: TypeCheckFlag[]): TypeCheckFlag[] {
  return [...flags].sort((a, b) => a.start - b.start || a.end - b.end || a.kind.localeCompare(b.kind));
}

/** Inspect text and return every flagged span. The original text is never rewritten here. */
export function inspectTypedText(text: string): TypeCheckReport {
  const source = typeof text === 'string' ? text : '';
  const tokens = tokenizeWords(source);
  const mishearings = collectVendorMishearings(source, tokens);
  const dictionary = collectDictionary(source, tokens).filter((flag) => (
    !mishearings.some((hit) => hit.start <= flag.start && hit.end >= flag.end)
  ));
  const flags = uniqueFlags(sortFlags([
    ...collectRepeatedWords(source, tokens),
    ...collectArticleCollisions(source, tokens),
    ...mishearings,
    ...dictionary,
    ...collectRunOns(source),
    ...collectRedacted(source),
    ...collectBrokenTokens(source),
    ...collectAmbiguous(source),
    ...collectUnmatched(source),
  ]));
  return { text: source, flags, dictionary: TYPE_CHECK_DICTIONARY };
}

export function applyFlagSuggestion(text: string, flag: TypeCheckFlag, suggestion: string): string {
  if (flag.start < 0 || flag.end > text.length || flag.start >= flag.end) return text;
  if (text.slice(flag.start, flag.end) !== flag.span) return text;
  return text.slice(0, flag.start) + suggestion + text.slice(flag.end);
}

/** Append a dictation result to the latest field text without dropping typed edits. */
export function appendDictationTranscript(current: string, transcript: string): string {
  const piece = transcript.trim();
  if (!piece) return current;
  if (!current) return piece;
  if (/\s$/.test(current) || /^[,.;:!?)]/.test(piece)) return current + piece;
  return `${current} ${piece}`;
}

export function reviewStatus(input: {
  text: string;
  flags: TypeCheckFlag[];
  keptIds: Iterable<string>;
  confirmed: boolean;
}): 'EMPTY' | 'NEEDS REVIEW' | 'READY TO CONFIRM' | 'CONFIRMED BY HUMAN' {
  if (!input.text.trim()) return 'EMPTY';
  if (input.confirmed) return 'CONFIRMED BY HUMAN';
  const kept = new Set(input.keptIds);
  const open = input.flags.filter((flag) => !kept.has(flag.id));
  return open.length ? 'NEEDS REVIEW' : 'READY TO CONFIRM';
}
