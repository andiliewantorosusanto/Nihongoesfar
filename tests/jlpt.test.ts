import assert from 'node:assert/strict';
import { test } from 'node:test';
import grammar from '../content/jlpt-n5/grammar.json' with { type: 'json' };
import reading from '../content/jlpt-n5/reading.json' with { type: 'json' };
import { entries } from '../app/lib/content/content.ts';
import { n5Round, n5Sections } from '../app/lib/practice/jlpt.ts';

const sections = n5Sections(entries);
test('each N5 section has at least 100 distinct prompts with distinct choices', () => {
  assert.equal(sections.length, 3);
  for (const { items, title } of sections) {
    assert.ok(items.length >= 100, title);
    assert.equal(new Set(items.map((q) => q.text.trim())).size, items.length, title);
    for (const q of items) {
      assert.ok(q.text.trim() && q.explanation.trim());
      assert.equal(q.choices.length, q.audio ? 3 : 4, q.text);
      assert.ok(q.choices.every((c) => c.trim() === c && c.length));
      assert.equal(new Set(q.choices).size, q.choices.length, q.text);
      assert.ok(q.choices.includes(q.answer));
    }
  }
});
test('vocabulary uses notebook examples, reading has a question and listening uses audio', () => {
  assert.ok(sections[0].items.every((q) => q.word?.examples.length && q.word.level === 'N5'));
  const language = sections[1].items;
  assert.ok(language.some((q) => q.question));
  assert.ok(language.every((q) => q.question || q.text.includes('（　）')));
  assert.ok(sections[2].items.every((q) => q.audio));
  assert.ok(sections[2].items.some((q) => !q.question));
  assert.ok(sections[2].items.some((q) => q.question));
});
test('short, full and retry rounds preserve answer keys without modifying the bank', () => {
  for (const { items } of sections) {
    const before = structuredClone(items);
    const round = n5Round(items);
    assert.equal(n5Round(items, 10).length, 10);
    assert.deepEqual(new Set(round.map((q) => q.text)), new Set(items.map((q) => q.text)));
    const retry = n5Round(round.slice(0, 3));
    assert.equal(retry.length, 3);
    for (const q of [...round, ...retry]) {
      const original = items.find((o) => o.text === q.text)!;
      assert.equal(q.answer, original.answer);
      assert.deepEqual(new Set(q.choices), new Set(original.choices));
    }
    assert.deepEqual(items, before);
  }
});

test('every grammar prompt has one gap and every passage has a question', () => {
  for (const row of grammar) {
    assert.equal(row.text.split('（　）').length, 2, row.text);
    assert.equal(row.question, '');
  }
  for (const row of reading) assert.ok(row.question.trim(), row.text);
});
