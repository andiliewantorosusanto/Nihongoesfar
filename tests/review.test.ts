import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entries } from '../app/lib/content/content.ts';
import {
  dueCards,
  newCard,
  rate,
  wordKey,
  unseenWords,
  newWordRound,
} from '../app/lib/practice/review.ts';

const cold = newCard(
  {
    japanese: '寒い',
    reading: 'さむい',
    meaning: 'cold (weather)',
    example: { japanese: '今日は寒いです。', meaning: 'It is cold today.' },
  },
  100,
);
const day = 86400000;

test('Good extends the interval, Easy advances faster, and forgotten words return in minutes', () => {
  let card = cold;
  for (const days of [1, 3, 7, 14, 30, 60, 120, 240, 365, 365]) {
    const next = rate(card, 'Good', card.due);
    assert.equal(next.due, card.due + day * days);
    card = next;
  }
  assert.equal(rate(cold, 'Easy', 100).due, 100 + 4 * day);
  assert.equal(rate(card, 'Again', 200).due, 60200);
  assert.equal(rate(card, 'Hard', 200).due, 600200);
  assert.equal(rate(rate(card, 'Again', 200), 'Good', 60200).days, 1);
});

test('rounds include only due words, oldest first, with distinct readings for reading mode', () => {
  const kana = newCard({ japanese: 'ここ', reading: 'ここ', meaning: 'here' }, 50);
  const custom = newCard({ japanese: '猫', reading: '', meaning: 'cat' }, 0);
  const cards = [cold, kana, custom];
  assert.deepEqual(dueCards(cards, 'Recall', 99), [custom, kana]);
  assert.deepEqual(dueCards(cards, 'Recognition', 100), [custom, kana, cold]);
  assert.deepEqual(dueCards(cards, 'Reading', 100), [cold]);
});

test('bookmarks match by spelling and reading across sources', () => {
  assert.equal(wordKey(cold), wordKey({ ...cold, reading: ' さむい ' }));
  assert.notEqual(wordKey(cold), wordKey({ ...cold, reading: '' }));
});

test('rating a saved word preserves its identity and example', () => {
  const reviewed = rate(cold, 'Good', 100);
  assert.equal(wordKey(reviewed), wordKey(cold));
  assert.deepEqual(reviewed.example, cold.example);
});

test('notebook rounds work with an empty deck and keep the example for 寒い', () => {
  const pool = unseenWords(entries, new Set(), 'Recognition', 'all');
  assert.ok(pool.some((e) => e.kind === 'vocabulary'));
  assert.ok(pool.every((e) => e.kind === 'vocabulary' || e.kind === 'adjectives'));
  const round = newWordRound(pool, 100);
  assert.equal(round.length, 10);
  assert.equal(new Set(round.map(wordKey)).size, 10);
  const adjectives = unseenWords(entries, new Set(), 'Recall', 'adjectives');
  assert.ok(adjectives.every((e) => e.kind === 'adjectives'));
  const [card] = newWordRound(
    adjectives.filter((e) => e.reading === 'さむい'),
    100,
  );
  assert.equal(wordKey(card), wordKey(cold));
  assert.ok(card.example?.japanese);
  assert.ok(card.example?.meaning);
});

test('new words skip scheduled cards and duplicates while respecting reading mode', () => {
  const pool = unseenWords(entries, new Set(), 'Recognition', 'vocabulary');
  const kana = pool.find((e) => e.reading === e.japanese)!;
  const [first, second] = pool.filter((e) => e.reading !== e.japanese);
  const saved = rate(newWordRound([first], 100)[0], 'Good', 100);
  assert.deepEqual(
    unseenWords([first, kana, second, second], new Set([wordKey(saved)]), 'Reading', 'all'),
    [second],
  );
});
