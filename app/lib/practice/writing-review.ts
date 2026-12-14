import type { Entry } from '../content/types.ts';
import { newCard, type Card, type Script } from './review.ts';

export type { Script } from './review.ts';
export type WritingCard = Card & { writing: Script };

export function writingCards(entries: Entry[], strokeIds: string[], saved: Card[]): WritingCard[] {
  const available = new Set(strokeIds);
  const previous = new Map(saved.filter((c) => c.writing).map((c) => [c.japanese, c]));
  const result: WritingCard[] = [];
  for (const e of entries) {
    if (!available.has(e.japanese)) continue;
    let writing: Script;
    if (e.kind === 'kanji') writing = 'Kanji';
    else if (
      e.kind === 'kana' &&
      e.tags.includes('Basic kana') &&
      (e.topic === 'Hiragana' || e.topic === 'Katakana')
    )
      writing = e.topic;
    else continue;
    // The entry reading is often a compound (富士山 for 山). Prompt with character readings.
    const reading =
      writing === 'Kanji' ? [e.kun, e.on].filter((r) => r && r !== '—').join(' / ') : e.romaji!;
    const card = previous.get(e.japanese);
    result.push({
      ...newCard({ japanese: e.japanese, reading, meaning: e.meaning }, card?.due ?? 0),
      days: card?.days ?? 0,
      writing,
    });
  }
  return result;
}

export function shuffleWriting(cards: WritingCard[]) {
  const result = [...cards];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
