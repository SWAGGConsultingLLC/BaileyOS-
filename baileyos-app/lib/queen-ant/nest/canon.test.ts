import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCanonTextFile, verseText } from './canon.ts';

test('string verses keep chapter order', () => {
  const verses = parseCanonTextFile(1, 'Genesis', {
    parts: [{ chapters: [['In the beginning God created the heaven and the earth.', 'And the earth was without form.']] }],
  });
  assert.equal(verses.length, 2);
  assert.equal(verses[0]?.verse, 1);
  assert.equal(verses[1]?.verse, 2);
  assert.match(verses[0]?.text ?? '', /beginning/);
});

test('Enoch style {n,t} verse objects keep the given verse number', () => {
  const parsed = verseText({ n: 12, t: 'And the sun and the stars bring in all the years exactly.' });
  assert.deepEqual(parsed, { n: 12, t: 'And the sun and the stars bring in all the years exactly.' });
  const labeled = verseText({ n: '1', t: 'The words of the blessing of Enoch.' });
  assert.deepEqual(labeled, { n: 1, t: 'The words of the blessing of Enoch.' });
  const verses = parseCanonTextFile(14, 'Henok (1 Enoch)', {
    parts: [{
      chapters: [[
        { n: '1', t: 'The words of the blessing of Enoch.' },
        { n: '2', t: 'Which he spake and said.' },
      ]],
    }],
  });
  assert.equal(verses[0]?.book, 14);
  assert.equal(verses[0]?.verse, 1);
  assert.equal(verses[1]?.verse, 2);
  assert.match(verses[0]?.text ?? '', /Enoch/);
});

test('lettered Enoch verse labels stay on the parsed verse', () => {
  const parsed = verseText({ n: '6a', t: 'In those days ye shall make your names an eternal execration.' });
  assert.deepEqual(parsed, { n: '6a', t: 'In those days ye shall make your names an eternal execration.' });
});

test('mixed string and object verses in one chapter both parse', () => {
  const verses = parseCanonTextFile(14, 'Henok (1 Enoch)', {
    parts: [{ chapters: [['plain string verse', { n: 9, t: 'object verse' }]] }],
  });
  assert.equal(verses.length, 2);
  assert.equal(verses[0]?.verse, 1);
  assert.equal(verses[1]?.verse, 9);
});
