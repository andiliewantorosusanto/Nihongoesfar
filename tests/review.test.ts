import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dueCards, newCard, parseBackup, rate, wordKey } from '../app/lib/practice/review.ts';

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

test('backup preserves examples and schedules and rejects malformed batches', () => {
  const card = rate(cold, 'Easy', 100);
  const encode = (cards: unknown[]) => JSON.stringify({ version: 1, cards });
  assert.deepEqual(parseBackup(encode([card])), [card]);
  for (const bad of [
    null,
    { ...card, days: -1 },
    { ...card, due: 'today' },
    { ...card, example: {} },
    { ...card, meaning: ' ' },
  ]) {
    assert.throws(() => parseBackup(encode([card, bad])));
  }
  assert.throws(() => parseBackup('{}'));
});
