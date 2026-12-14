import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entries } from '../app/lib/content/content.ts';
import strokeData from '../public/stroke-data.json' with { type: 'json' };
import { writingCards, shuffleWriting } from '../app/lib/practice/writing-review.ts';
import { firstMismatch } from '../app/lib/practice/stroke-check.ts';
import { dueCards, newCard, parseBackup, rate, wordKey } from '../app/lib/practice/review.ts';

const ids = Object.keys(strokeData.characters);
const cards = writingCards(entries, ids, []);
test('shuffled writing rounds cover the basic syllabaries and supported kanji once each', () => {
  for (const script of ['Hiragana', 'Katakana', 'Kanji']) {
    const pool = cards.filter((c) => c.writing === script);
    assert.equal(
      pool.length,
      script === 'Kanji'
        ? entries.filter((e) => e.kind === 'kanji' && ids.includes(e.japanese)).length
        : 46,
    );
    const shuffled = shuffleWriting(pool);
    assert.deepEqual(new Set(shuffled), new Set(pool));
    assert.equal(new Set(shuffled.map((c) => c.japanese)).size, pool.length);
    assert.ok(pool.every((c) => c.reading && !c.reading.includes(c.japanese)));
  }
  assert.equal(cards.find((c) => c.japanese === 'ぬ')?.reading, 'nu');
  assert.equal(cards.find((c) => c.japanese === '山')?.reading, 'やま / サン');
  assert.deepEqual(writingCards(entries, [], []), []);
});
test('writing schedules survive backup separately from matching word cards', () => {
  const mountain = cards.find((c) => c.japanese === '山')!;
  const word = newCard(mountain, 1);
  const writing = rate(mountain, 'Again', 100);
  assert.notEqual(wordKey(word), wordKey(writing));
  const saved = parseBackup(JSON.stringify({ version: 1, cards: [word, writing] }));
  assert.deepEqual(saved, [word, writing]);
  assert.deepEqual(dueCards(saved, 'Recall', 70000), [word]);
  assert.deepEqual(
    writingCards(entries, ids, saved).find((c) => c.japanese === '山'),
    writing,
  );
  assert.throws(() =>
    parseBackup(JSON.stringify({ version: 1, cards: [{ ...writing, writing: 'other' }] })),
  );
});
test('whole attempts flag reversed, missing, extra and out-of-order strokes', () => {
  const first = [
      { x: 10, y: 20 },
      { x: 90, y: 20 },
    ],
    second = [
      { x: 10, y: 80 },
      { x: 90, y: 80 },
    ];
  const expected = [first, second];
  assert.equal(firstMismatch(expected, expected), null);
  assert.equal(firstMismatch([first, second.toReversed()], expected), 2);
  assert.equal(firstMismatch([first], expected), 2);
  assert.equal(firstMismatch([...expected, second], expected), 3);
  assert.equal(firstMismatch([second, first], expected), 1);
});
