import groups from '../../../content/jlpt-n5/vocabulary.json' with { type: 'json' };
import grammar from '../../../content/jlpt-n5/grammar.json' with { type: 'json' };
import reading from '../../../content/jlpt-n5/reading.json' with { type: 'json' };
import listening from '../../../content/jlpt-n5/listening.json' with { type: 'json' };
import type { Entry } from '../content/types.ts';
import { shuffle } from './review.ts';

export type Item = {
  instruction: string;
  text: string;
  question: string;
  choices: string[];
  answer: string;
  explanation: string;
  word?: Entry;
  audio?: boolean;
};

function vocabulary(entries: Entry[]): Item[] {
  const words = new Map(
    entries
      .filter((e) => e.level === 'N5' && (e.kind === 'adjectives' || e.kind === 'vocabulary'))
      .map((e) => [e.japanese, e]),
  );
  return groups.flatMap((group) => {
    const options = group.map((name) => {
      const entry = words.get(name);
      if (!entry) throw new Error('Missing N5 word: ' + name);
      return entry;
    });
    return options.map((word, index) => {
      const reading = index % 2 === 0;
      const field = reading ? 'reading' : 'japanese';
      return {
        instruction: reading ? 'Choose the reading.' : 'Choose the spelling.',
        text: reading ? word.japanese : word.reading,
        question: '',
        choices: options.map((option) => option[field]),
        answer: word[field],
        explanation: word.japanese + ' · ' + word.reading + ' · ' + word.meaning,
        word,
      };
    });
  });
}

function questions(rows: typeof grammar, audio = false): Item[] {
  return rows.map((row) => ({
    ...row,
    audio,
    answer: row.choices[0],
    instruction: audio
      ? row.question
        ? 'Listen and answer.'
        : 'Choose the best reply.'
      : row.question
        ? 'Read and answer.'
        : 'Fill in the blank.',
  }));
}

export function n5Sections(entries: Entry[]) {
  return [
    { title: 'Vocabulary', description: 'Kanji readings and spelling', items: vocabulary(entries) },
    {
      title: 'Grammar & reading',
      description: 'Sentence gaps, messages and short passages',
      items: [...questions(grammar), ...questions(reading)],
    },
    {
      title: 'Listening',
      description: 'Short prompts and replies · Japanese text-to-speech',
      items: questions(listening, true),
    },
  ];
}

export function n5Round(items: Item[], size = items.length) {
  return shuffle(items)
    .slice(0, size)
    .map((item) => ({ ...item, choices: shuffle(item.choices) }));
}
