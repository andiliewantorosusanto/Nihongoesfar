import plan from '../../../public/guides/daily-study.json' with { type: 'json' };
import { verbExercise } from './verb-practice.ts';
import { wordForms } from '../japanese/word-forms.ts';
import { toRomaji } from '../japanese/romaji.ts';
import type { Entry, GuidedExercise } from '../content/types.ts';
import { normalize, meaningAnswers } from './learning.ts';
import { shuffle, newCard, wordKey, type Card, type Word } from './review.ts';
import type { Item } from './jlpt.ts';

export const sessions = plan.map(([title, goal, words, kanji, topics, targets]) => ({
  title,
  goal,
  words: words.split(' '),
  kanji: [...kanji],
  topics: topics.split(' '),
  targets: targets.split('|'),
}));
export type Drill = {
  skill: string;
  prompt: string;
  answers: string[];
  note: string;
  audio?: string;
  choices?: string[];
  tiles?: string[];
  model?: boolean;
  card?: Card;
  table?: string[][];
  blank?: string;
};
export type Activity = { title: string; items: Drill[] };
export type Progress = {
  session: number;
  activities: Activity[];
  done: number[];
  missed: number[][];
};
export function advance(progress: Progress, index: number, correct: boolean): Progress {
  const position = progress.done[index];
  if (position >= progress.activities[index].items.length) return progress;
  return {
    ...progress,
    done: progress.done.map((n, i) => (i === index ? n + 1 : n)),
    missed: progress.missed.map((list, i) =>
      i === index && !correct ? [...list, position] : list,
    ),
  };
}
export type Mistake = { item: Drill; last: string; wins: number };
export function keyOf(item: Drill) {
  return JSON.stringify([item.skill, item.prompt, item.audio, item.answers[0]]);
}
export function record(mistakes: Mistake[], item: Drill, correct: boolean, today: string) {
  const old = mistakes.find((m) => keyOf(m.item) === keyOf(item));
  if (correct && (!old || old.last === today)) return mistakes;
  const rest = mistakes.filter((m) => keyOf(m.item) !== keyOf(item));
  if (correct && old?.wins) return rest;
  return [...rest, { item, last: today, wins: correct ? 1 : 0 }];
}
export function matches(item: Drill, input: string) {
  return !!normalize(input) && item.answers.some((a) => normalize(a) === normalize(input));
}
export function recallAnswers(c: Word) {
  return [...new Set([c.japanese, c.reading, toRomaji(c.reading)].filter(Boolean))];
}
export function recall(c: Card, mode = 'Recall'): Drill {
  const meaning = mode === 'Recognition';
  const answers = meaning
    ? meaningAnswers(c.meaning)
    : mode === 'Reading'
      ? [c.reading]
      : recallAnswers(c);
  return {
    skill: mode,
    prompt: mode === 'Recall' ? c.meaning : c.japanese,
    answers,
    note: [c.japanese, c.reading, c.meaning, c.example?.japanese, c.example?.meaning]
      .filter(Boolean)
      .join(' · '),
    card: c,
  };
}
export function writing(c: Card): Drill {
  return {
    skill: 'Write from memory',
    prompt: c.writing + ' · ' + (c.writing === 'Kanji' ? c.meaning : c.reading),
    answers: [c.japanese],
    note: c.reading,
    card: c,
  };
}
export function exam(item: Item): Drill {
  return {
    skill: item.instruction,
    prompt: item.audio
      ? item.question || 'Choose a reply'
      : [item.text, item.question].join(' ').trim(),
    audio: item.audio ? item.text : undefined,
    answers: [item.answer],
    choices: shuffle(item.choices),
    note: item.explanation,
  };
}
export function sentence(ex: GuidedExercise, free = false): Drill {
  const f = ex.feedback;
  const answer = ex.answers.map((a) => a.replaceAll('|', ' '));
  if (
    ex.type === 'gap' &&
    ex.context?.text.match(/___(?:行|いき|帰|かえ|来|きま)/) &&
    ['に', 'へ'].includes(answer[0]) &&
    ex.explanation.includes('destination')
  )
    answer.push('に', 'へ');
  return {
    skill: free
      ? 'Write your own'
      : ex.type === 'tiles'
        ? 'Arrange the words'
        : ex.type === 'gap'
          ? 'Fill the gap'
          : 'Translate',
    prompt: free
      ? 'Write a sentence using ' +
        (f.tiles || [])
          .map((t) => t.text)
          .filter((t) => t.length > 1)
          .slice(0, 2)
          .join(' · ')
      : [ex.prompt, ex.context?.text].filter(Boolean).join(' '),
    answers: free ? [f.text] : answer,
    tiles: !free && ex.type === 'tiles' ? shuffle((ex.tiles || []).map((t) => t.text)) : undefined,
    model: free,
    note: [f.text, f.reading, f.meaning, ex.explanation].filter(Boolean).join(' · '),
  };
}
export function sentenceSet(entries: Entry[], session: number, mode = 'Progressive') {
  const pool = entries
    .filter((e) => sessions[session].topics.includes(e.id))
    .flatMap((e) => e.exercises || []);
  const usable = shuffle(
    pool.filter((e) => !e.alternate && !e.particleSegments && !e.choices?.length),
  );
  const types =
    mode === 'Progressive' ? ['tiles', 'gap', 'typing', 'typing', 'free'] : Array(5).fill(mode);
  const result: Drill[] = [];
  for (const type of types) {
    const candidates = usable.filter(
      (e) =>
        e.type === (type === 'free' ? 'typing' : type) &&
        (type !== 'free' || e.feedback.tiles?.some((t) => t.text.length > 1)),
    );
    const chosen =
      candidates.find((e) => !result.some((q) => q.note.startsWith(e.feedback.text))) ||
      candidates[0];
    if (chosen && !result.some((q) => q.note.startsWith(chosen.feedback.text)))
      result.push(sentence(chosen, type === 'free'));
  }
  return result;
}

export function forms(words: Entry[], targets: string[], focus: string[] = []): Drill[] {
  const rows = words.flatMap((e) => {
    const data = wordForms(e);
    if (!data) return [];
    const verb = e.kind === 'vocabulary';
    const table = data.table.rows.map(([label, value]) => [label.text, value.text, value.reading]);
    return data.table.rows.flatMap(([label, value]) => {
      const name = label.text === 'Polite present' ? 'Polite' : label.text;
      const reverse = name === 'Dictionary / casual';
      if (
        targets.includes('Mixed')
          ? [
              'Adverb form',
              'While … (ながら)',
              'Becomes …',
              'ます-stem',
              'Casual present',
            ].includes(name)
          : !targets.includes(reverse ? 'Dictionary' : name)
      )
        return [];
      const answers = [value.text, value.reading, toRomaji(value.reading)];
      if (!verb) {
        for (const a of answers.slice(0, 2)) {
          if (a.includes('じゃ')) answers.push(a.replace('じゃ', 'では'));
          if (a.endsWith('くないです')) answers.push(a.replace(/くないです$/, 'くありません'));
          if (a.endsWith('くなかったです'))
            answers.push(a.replace(/くなかったです$/, 'くありませんでした'));
        }
      }
      const rule = verb && !reverse ? verbExercise(e, name)?.explanation : data.note;
      return [
        {
          skill: reverse ? 'Dictionary' : name,
          prompt: reverse ? table[1][1] : e.japanese,
          answers,
          note: [e.meaning, data.group, rule].filter(Boolean).join(' · '),
          table,
        },
      ];
    });
  });
  return shuffle(rows)
    .sort((a, b) => Number(focus.includes(b.prompt)) - Number(focus.includes(a.prompt)))
    .slice(0, 10);
}
export const contrasts = [
  ['Cold weather', '寒い', '冷たい'],
  ['Cold water', '冷たい', '寒い'],
  ['Hot soup', '熱い', '暑い'],
  ['Hot weather', '暑い', '熱い'],
  ['Borrow a book', '借りる', '貸す'],
  ['Lend a book', '貸す', '借りる'],
  ['Teach Japanese', '教える', '習う'],
  ['Learn from a teacher', '習う', '教える'],
  ['A person is here', 'いる', 'ある'],
  ['A desk is here', 'ある', 'いる'],
  ['Open the window', '開ける', '閉める'],
  ['Close the door', '閉める', '開ける'],
  ['Enter a room', '入る', '出る'],
  ['Leave a room', '出る', '入る'],
  ['Give a friend a gift', 'あげる', 'もらう'],
  ['Receive a gift', 'もらう', 'あげる'],
  ['Put on shoes', '履く', '着る'],
  ['Put on a shirt', '着る', '履く'],
].map(([prompt, answer, other]) => ({
  skill: 'Confusing words',
  prompt,
  answers: [answer],
  choices: [answer, other],
  note: prompt + ' · ' + answer,
}));
export function daily(
  entries: Entry[],
  cards: Card[],
  characters: Card[],
  session: number,
  now: number,
  mistakes: Mistake[],
  checkpoint: Drill[],
): Progress {
  const day = sessions[session];
  const words = entries.filter((e) => e.kind === 'adjectives' || e.kind === 'vocabulary');
  const focus = day.words.map((name) => words.find((e) => e.japanese === name)!);
  const vocab = focus.map((e) => recall(newCard({ ...e, example: e.examples[0] }, now)));
  const due = cards
    .filter((c) => !c.writing && c.due <= now && !day.words.includes(c.japanese))
    .sort((a, b) => a.due - b.due);
  const retry = mistakes.slice(0, 5).map((m) => m.item);
  // Keep each review skill independent even when two prompts share a card.

  const used = new Set(retry.flatMap((q) => (q.card ? [wordKey(q.card)] : [])));
  const review = due
    .filter((c) => !used.has(wordKey(c)))
    .slice(0, 15 - retry.length)
    .map((c) => recall(c));
  const kana = shuffle(characters.filter((c) => c.writing !== 'Kanji' && !used.has(wordKey(c))))
    .sort((a, b) => (a.due || now) - (b.due || now))
    .slice(0, 5);
  const kanji = day.kanji.flatMap((ch) => {
    const e = entries.find((e) => e.kind === 'kanji' && e.japanese === ch)!;
    const w =
      words.find(
        (word) =>
          word.japanese.includes(ch) &&
          day.words.includes(word.japanese) &&
          word.japanese.length > 1,
      ) || e.examples[0];
    const c = characters.find((c) => c.japanese === ch);
    return [
      { skill: 'Read the word', prompt: w.japanese, answers: [w.reading], note: w.meaning },
      ...(c ? [writing(c)] : []),
    ];
  });
  const audio: Drill[] = focus.slice(0, 3).map((e, i) => {
    const example = e.examples[0];
    if (i === 1 && example?.reading)
      return {
        skill: 'Dictation',
        prompt: 'Type the sentence in kana or Japanese',
        audio: example.japanese,
        answers: [example.japanese, example.reading],
        note: example.meaning,
      };
    return {
      skill: 'Listen for meaning',
      prompt: 'What does the word mean?',
      audio: e.reading,
      answers: meaningAnswers(e.meaning),
      choices: shuffle([
        e.meaning,
        ...shuffle(focus.filter((w) => w.meaning !== e.meaning))
          .slice(0, 2)
          .map((w) => w.meaning),
      ]),
      note: e.japanese + ' · ' + e.meaning,
    };
  });
  // Ask for a word in context after first recalling it on its own.
  const contextual = focus.find(
    (e) => e.examples[0]?.japanese.includes(e.japanese) && e.examples[0].japanese !== e.japanese,
  );
  if (contextual) {
    const example = contextual.examples[0];
    audio[2] = {
      skill: 'Listen and complete',
      prompt: example.japanese.replace(contextual.japanese, '（　）'),
      audio: example.japanese,
      answers: recallAnswers(contextual),
      note: example.meaning,
    };
  }
  const activities: Activity[] = [
    { title: 'Review', items: [...retry, ...review] },
    { title: 'Vocabulary', items: vocab },
    { title: 'Forms', items: forms(words, day.targets, day.words) },
    { title: 'Sentences', items: sentenceSet(entries, session) },
    { title: 'Kanji', items: kanji },
    { title: 'Handwriting', items: kana.map(writing) },
    { title: 'Listening', items: audio },
    { title: 'N5 checkpoint', items: checkpoint },
  ].filter((a) => a.items.length);
  return { session, activities, done: activities.map(() => 0), missed: activities.map(() => []) };
}

export function bookDrill(
  entry: Entry,
  skill: string,
  answers: string[],
  exercise?: GuidedExercise,
  word?: string,
): Drill {
  if (exercise) {
    const drill = sentence(exercise);
    const parts = exercise.particleSegments?.map((t) => t.text).join('（　）');
    return {
      ...drill,
      skill: skill === 'conjugation' ? 'Verb form' : parts ? 'Particles' : exercise.type,
      prompt: parts || drill.prompt,
      choices: exercise.choices?.map((c) => c.text),
    };
  }
  if (skill === 'writing')
    return writing({
      ...newCard(entry, 0),
      writing: entry.kind === 'kanji' ? 'Kanji' : (entry.topic as 'Hiragana' | 'Katakana'),
      reading:
        entry.kind === 'kanji'
          ? [entry.kun, entry.on].filter(Boolean).join(' / ')
          : entry.romaji || entry.reading,
    });
  const prompt =
    skill === 'recognition'
      ? entry.topic + ' · ' + entry.romaji
      : skill === 'grammar'
        ? entry.exercise?.prompt
        : word ||
          (entry.kind === 'kanji' && skill === 'reading'
            ? entry.examples[0]?.japanese
            : entry.japanese);
  return {
    skill,
    prompt: prompt || entry.title,
    answers,
    note:
      entry.exercise && skill === 'grammar'
        ? entry.exercise.explanation
        : entry.compounds?.find((w) => w.japanese === word)?.meaning || entry.meaning,
  };
}

export function transforms(words: Entry[]): Drill[] {
  const subjects: Record<string, string> = {
    寒い: '今日',
    暑い: '今日',
    涼しい: '今日',
    暖かい: '今日',
    静か: '教室',
    きれい: '部屋',
    高い: '時計',
    安い: '車',
    おいしい: '料理',
    いい: '天気',
    忙しい: '私',
    楽しい: '旅行',
    難しい: 'テスト',
    おもしろい: '映画',
    面白い: '映画',
    にぎやか: '町',
  };
  return shuffle(words.filter((e) => e.kind === 'adjectives' && subjects[e.japanese]))
    .slice(0, 10)
    .map((e) => {
      const [row] = forms([e], ['Polite negative', 'Polite past', 'Polite past negative']);
      const topic = subjects[e.japanese];
      const prefix = topic === '今日' && row.skill.includes('past') ? '昨日は' : topic + 'は';
      return {
        ...row,
        prompt: topic + 'は' + e.japanese + 'です。 → ' + prefix + '…',
        answers: row.answers.filter((a) => !/[a-z]/.test(a)).map((a) => prefix + a),
        note: row.note,
      };
    });
}
