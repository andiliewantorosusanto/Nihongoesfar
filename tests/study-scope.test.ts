import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entries } from '../app/lib/content/content.ts';
import { grade, makePractice } from '../app/lib/practice/learning.ts';
import { staticResult } from '../app/lib/api/static-api.ts';

test('meaning checks accept short translations without splitting parenthetical notes', () => {
  for (const [word, answer] of [
    ['寒い', 'cold'],
    ['冷たい', 'cold'],
    ['暑い', 'hot'],
    ['熱い', 'hot'],
  ]) {
    const e = entries.find((e) => e.japanese === word)!;
    assert.ok(grade(e, 'meaning', answer));
    assert.ok(grade(e, 'meaning', e.meaning));
    assert.ok(!grade(e, 'meaning', 'liquids)'));
    assert.ok(!grade(e, 'meaning', ''));
  }
});
test('practice honors visible kana and leaves dictionary-only terms out of default kanji rounds', () => {
  const entryIds = entries
    .filter((e) => e.topic === 'Hiragana' && e.tags.includes('Basic kana'))
    .slice(0, 5)
    .map((e) => e.id);
  const { queue } = staticResult(entries, 'practice', { kind: 'kana', entryIds });
  assert.ok(queue?.length);
  for (const q of queue) assert.ok(entryIds.includes(q.entryId));
  for (const e of entries.filter((e) => e.kind === 'kanji')) {
    const items = makePractice(entries, [], { entryId: e.id, skill: 'reading' });
    assert.ok(items.length);
    for (const q of items) assert.ok(!q.word || e.examples.some((w) => w.japanese === q.word));
  }
});
