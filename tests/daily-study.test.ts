import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entries } from '../app/lib/content/content.ts';
import strokes from '../public/stroke-data.json' with { type: 'json' };
import { writingCards } from '../app/lib/practice/writing-review.ts';
import {
  advance,
  daily,
  sessions,
  recall,
  forms,
  record,
  matches,
  transforms,
  sentenceSet,
  exam,
} from '../app/lib/practice/study.ts';
import { n5Sections } from '../app/lib/practice/jlpt.ts';
import { newCard } from '../app/lib/practice/review.ts';
const characters = writingCards(entries, Object.keys(strokes.characters), []);
const cold = newCard(
  entries.find((e) => e.japanese === '寒い')!,
  0,
);
test('all fourteen sessions use real words, supported strokes, progressive sentences and audio', () => {
  assert.equal(sessions.length, 14);
  for (const [index, session] of sessions.entries()) {
    const checkpoint =
      (index + 1) % 7 === 0 ? n5Sections(entries).map((section) => exam(section.items[0])) : [];
    const p = daily(entries, [], characters, index, 100, [], checkpoint);
    const [words, forms, sentences, kanji, kana, audio, quiz] = p.activities;
    assert.deepEqual(
      words.items.map((i) => i.card?.japanese),
      session.words,
    );
    assert.equal(forms.items.length, 10);
    assert.equal(sentences.items.length, 5, session.title);
    assert.ok(sentences.items.at(-1)?.model);
    assert.deepEqual(
      kanji.items.flatMap((q) => (q.card ? [q.card.japanese] : [])),
      session.kanji,
    );
    assert.equal(kana.items.length, 5);
    assert.equal(new Set(kana.items.map((q) => q.prompt)).size, 5);
    assert.equal(audio.items.length, 3);
    assert.ok(audio.items.every((q) => q.audio));
    assert.equal(quiz?.items.length || 0, checkpoint.length);
    for (const item of p.activities.flatMap((a) => a.items)) {
      assert.ok(item.answers[0]?.trim() && item.prompt.trim(), item.prompt);
      assert.ok(matches(item, item.answers[0]), item.prompt);
      if (item.choices) assert.ok(item.choices.includes(item.answers[0]));
    }
    for (const mode of ['tiles', 'gap', 'typing', 'free']) {
      const set = sentenceSet(entries, index, mode);
      assert.ok(set.length);
      for (const drill of set) if (mode === 'tiles') assert.ok(drill.tiles?.length);
    }
  }
});
test('review is bounded and prioritizes missed skills over due words', () => {
  const cards = Array.from({ length: 24 }, (_, i) => ({ ...cold, japanese: String(i), due: i }));
  const errors = record([], recall(cold), false, 'Monday');
  const p = daily(entries, cards, characters, 0, 20, errors, []);
  assert.equal(p.activities[0].items.length, 15);
  assert.equal(p.activities[0].items[0].prompt, cold.meaning);
  assert.equal(p.activities[0].items.at(-1)?.card?.due, 13);
  assert.deepEqual(JSON.parse(JSON.stringify(p)).done, p.done);
});
test('recall accepts three scripts and mistakes need two later days for that skill', () => {
  const q = recall(cold);
  for (const a of ['samui', '寒い', 'さむい']) assert.ok(matches(q, a));
  assert.ok(!matches(q, 'atsui'));
  let errors = record([], q, false, '1');
  errors = record(errors, recall(cold, 'Reading'), true, '2');
  errors = record(errors, q, true, '1');
  assert.equal(errors[0].wins, 0);
  errors = record(errors, q, true, '2');
  assert.equal(record(errors, q, true, '2').length, 1);
  assert.equal(record(errors, q, true, '3').length, 0);
});
test('form and sentence transformations preserve irregular and adjective endings', () => {
  for (const [word, target, answer] of [
    ['行く', 'て-form', '行って'],
    ['いい', 'Polite past', 'よかったです'],
    ['静か', 'Polite negative', '静かではありません'],
    ['寒い', 'Polite past negative', 'さむくなかったです'],
  ]) {
    const e = entries.find((e) => e.japanese === word)!;
    assert.ok(matches(forms([e], [target])[0], answer));
  }
  assert.equal(transforms(entries).length, 10);
});

test('a completed answer survives reload and leaves other activities untouched', () => {
  const initial = daily(entries, [], characters, 0, 0, [], []);
  const saved = advance(initial, 1, false);
  const resumed = JSON.parse(JSON.stringify(saved));
  const next = advance(resumed, 1, true);
  assert.equal(next.done[0], 0);
  assert.equal(next.done[1], 2);
  assert.deepEqual(next.missed[1], [0]);
  assert.equal(initial.done[1], 0);
  assert.equal(next.activities[1].items[2].prompt, initial.activities[1].items[2].prompt);
});
