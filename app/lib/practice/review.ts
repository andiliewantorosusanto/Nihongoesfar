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

function validText(value: unknown) {
  return typeof value === 'string' && !!value.trim();
}

export function parseBackup(json: string): Card[] {
  const backup = JSON.parse(json);
  if (backup?.version !== 1 || !Array.isArray(backup.cards)) throw new Error('Invalid backup');
  return backup.cards.map((c: Card) => {
    if (
      !validText(c?.japanese) ||
      !validText(c.meaning) ||
      (c.writing !== undefined &&
        (c.due === 0 ||
          !['Kanji', 'Hiragana', 'Katakana'].includes(c.writing) ||
          Array.from(c.japanese.trim()).length !== 1)) ||
      typeof c.reading !== 'string' ||
      !Number.isSafeInteger(c.due) ||
      c.due < 0 ||
      c.due > 8640000000000000 ||
      !Number.isInteger(c.days) ||
      c.days < 0 ||
      c.days > 365 ||
      (c.example !== undefined &&
        (!validText(c.example?.japanese) || !validText(c.example.meaning)))
    ) {
      throw new Error('Invalid card');
    }
    return { ...newCard(c, c.due), days: c.days, ...(c.writing && { writing: c.writing }) };
  });
}
