import type { Entry } from '../content/types.ts';

export type Script = 'Hiragana' | 'Katakana' | 'Kanji';
export type Word = {
  japanese: string;
  reading: string;
  meaning: string;
  example?: { japanese: string; meaning: string };
};
export type Card = Word & { due: number; days: number; writing?: Script };
export const ratings = ['Again', 'Hard', 'Good', 'Easy'] as const;
export type Rating = (typeof ratings)[number];
export type Mode = 'Recognition' | 'Recall' | 'Reading';

export function wordKey(word: Word & { writing?: Script }) {
  if (word.writing) return 'writing:' + word.japanese;
  return JSON.stringify([word.japanese.trim(), word.reading.trim()]);
}

export function newCard(word: Word, now: number): Card {
  const { japanese, reading, meaning, example } = word;
  return {
    japanese: japanese.trim(),
    reading: reading.trim(),
    meaning: meaning.trim(),
    ...(example && { example: { japanese: example.japanese, meaning: example.meaning } }),
    days: 0,
    due: now,
  };
}

export function interval(days: number, rating: Rating) {
  if (rating === 'Again' || rating === 'Hard') {
    const minutes = rating === 'Again' ? 1 : 10;
    return { days: 0, delay: minutes * 60000, label: minutes + ' min' };
  }
  const steps = [1, 3, 7, 14, 30];
  const next =
    rating === 'Easy' ? Math.max(4, days * 3) : (steps.find((step) => step > days) ?? days * 2);
  const count = Math.min(next, 365);
  return { days: count, delay: count * 86400000, label: count === 1 ? '1 day' : count + ' days' };
}

export function rate(card: Card, rating: Rating, now: number): Card {
  const { days, delay } = interval(card.days, rating);
  return { ...card, days, due: now + delay };
}

export function canRead(word: Word) {
  return !!word.reading && word.reading !== word.japanese;
}

export function dueCards(cards: Card[], mode: Mode, now: number) {
  return cards
    .filter((c) => !c.writing && c.due <= now && (mode !== 'Reading' || canRead(c)))
    .sort((a, b) => a.due - b.due);
}

export type WordSource = 'all' | 'vocabulary' | 'adjectives';

export function unseenWords(entries: Entry[], saved: Set<string>, mode: Mode, source: WordSource) {
  const seen = new Set(saved);
  return entries.filter((entry) => {
    if (entry.kind !== 'vocabulary' && entry.kind !== 'adjectives') return false;
    if (source !== 'all' && entry.kind !== source) return false;
    if (mode === 'Reading' && !canRead(entry)) return false;
    const key = wordKey(entry);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function shuffle<T>(cards: T[]) {
  const result = [...cards];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export const roundSize = 10;

export function newWordRound(pool: Entry[], now: number) {
  return shuffle(pool)
    .slice(0, roundSize)
    .map((entry) => newCard({ ...entry, example: entry.examples[0] }, now));
}
