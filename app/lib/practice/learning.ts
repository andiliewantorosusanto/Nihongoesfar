import { verbExercises, verbExercise } from './verb-practice.ts';
import type { Entry } from '../content/content.ts';
import { topicBookFor } from '../guides/topic-books.ts';
import { tenseTopicFor } from '../guides/tense-topics.ts';
import practiceSources from '../../../public/guides/practice-sources.json' with { type: 'json' };
export type Skill = 'recognition' | 'reading' | 'meaning' | 'writing' | 'grammar' | 'conjugation';
export type Question = {
  id: string;
  entryId: string;
  skill: Skill;
  word?: string;
  exerciseId?: string;
  lessonId?: string;
};
export function normalize(s: string) {
  return s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s。、！？!?.,・]/g, '')
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}
export function skillsFor(e: Entry, hasStrokes: boolean): Skill[] {
  if (e.exercises?.length) return ['grammar'];
  if (e.kind === 'grammar') return e.exercises?.length || e.exercise ? ['grammar'] : [];
  if (e.kind === 'kana')
    return ['recognition', 'reading', ...(hasStrokes ? ['writing' as Skill] : [])];
  if (e.kind === 'kanji')
    return ['reading', 'meaning', ...(hasStrokes ? ['writing' as Skill] : [])];
  if (e.kind === 'adjectives' || e.kind === 'numbers')
    return e.exercise ? ['reading', 'meaning', 'grammar'] : ['reading', 'meaning'];
  return verbExercises(e).length ? ['reading', 'meaning', 'conjugation'] : ['reading', 'meaning'];
}
export function entryInBook(e: Entry, book: string) {
  if (book === 'vocabulary') return e.kind === 'vocabulary' && e.level !== 'Foundation';
  if (book === 'grammar')
    return (
      e.kind === 'grammar' &&
      !topicBookFor(e.id) &&
      e.id !== 'study-ask-time' &&
      !tenseTopicFor[e.id]
    );
  if (book === 'adjectives') return e.kind === 'adjectives';
  if (book === 'time') return e.kind === 'numbers' && ['Clock time', 'Minutes'].includes(e.topic);
  if (book === 'numbers')
    return (
      e.kind === 'numbers' &&
      !['Clock time', 'Minutes', 'Dates', 'Months', 'Weekdays', 'Durations'].includes(e.topic) &&
      ![
        'study-weekdays',
        'study-months',
        'study-dates',
        'study-relative-time',
        'study-durations',
        'study-every',
        'study-ages',
      ].includes(e.id) &&
      !e.id.startsWith('study-age-')
    );
  return book === 'notes' ? e.id.startsWith('custom-') : e.kind === book;
}
export function makePractice(
  entries: Entry[],
  strokeIds: string[],
  options: {
    kind?: string;
    entryId?: string;
    skill?: Skill;
    word?: string;
    mode?: 'guided' | 'mixed';
    previousQuestionIds?: string[];
    verbTarget?: string;
  } = {},
  random = Math.random,
): Question[] {
  if (options.mode === 'guided' && options.entryId) {
    const e = entries.find((e) => e.id === options.entryId);
    if (e?.exercises?.length) {
      const sourceIds = (practiceSources as Record<string, string[]>)[e.id] || [];
      const pool = entries
        .filter((entry) => entry.id === e.id || sourceIds.includes(entry.id))
        .flatMap((entry) =>
          (entry.exercises || [])
            .filter((exercise) => !exercise.alternate)
            .map((exercise) => ({ entry, exercise, id: entry.id + ':' + exercise.id })),
        );
      const previousIds = new Set(options.previousQuestionIds);
      const previousSentences = new Set(
        pool
          .filter((item) => previousIds.has(item.id))
          .map((item) => normalize(item.exercise.feedback.text)),
      );
      const usedSentences = new Set<string>();
      const queue: Question[] = [];
      // Sample each learning step, keeping recognition before independent production.
      const steps = pool.every((item) => item.exercise.particleSegments)
        ? Array.from({ length: Math.min(5, pool.length) }, () => 'gap')
        : ['meaning-choice', 'pattern-choice', 'gap', 'tiles', 'typing'];
      for (const type of steps) {
        const candidates = pool.filter((item) => item.exercise.type === type);
        if (!candidates.length) continue;
        const fresh = candidates.filter(
          (item) => !previousSentences.has(normalize(item.exercise.feedback.text)),
        );
        const available = fresh.length ? fresh : candidates;
        const distinct = available.filter(
          (item) => !usedSentences.has(normalize(item.exercise.feedback.text)),
        );
        const choices = distinct.length ? distinct : available;
        const selected = choices[Math.floor(random() * choices.length)];
        usedSentences.add(normalize(selected.exercise.feedback.text));
        queue.push({
          id: selected.id,
          entryId: selected.entry.id,
          exerciseId: selected.exercise.id,
          lessonId: e.id,
          skill: 'grammar',
        });
      }
      return queue;
    }
  }
  const questions: Question[] = [];
  for (const e of entries.filter(
    (e) =>
      (!options.kind || entryInBook(e, options.kind)) &&
      (!options.entryId || e.id === options.entryId),
  )) {
    for (const skill of skillsFor(e, strokeIds.includes(e.japanese)).filter(
      (s) => !options.skill || s === options.skill,
    )) {
      if (skill === 'conjugation') {
        for (const exercise of verbExercises(e).filter(
          (ex) => !options.verbTarget || ex.id === options.verbTarget,
        ))
          questions.push({
            id: e.id + ':conjugation:' + exercise.id,
            entryId: e.id,
            skill,
            word: exercise.id,
          });
      } else if (skill === 'grammar' && e.exercises?.length) {
        for (const exercise of e.exercises.filter((x) => !x.alternate))
          questions.push({
            id: e.id + ':' + exercise.id,
            entryId: e.id,
            skill,
            exerciseId: exercise.id,
          });
      } else if (skill === 'reading' && e.kind === 'kanji' && e.compounds?.length) {
        // Keep the full dictionary searchable, but quiz the notebook's own examples by default.
        const targets = options.word
          ? [options.word]
          : e.examples.map((example) => example.japanese);
        const available = targets.filter((word) => e.compounds!.some((c) => c.japanese === word));
        if (!options.word && !available.length)
          questions.push({ id: e.id + ':reading', entryId: e.id, skill });
        for (const word of new Set(available))
          questions.push({ id: e.id + ':reading:' + word, entryId: e.id, skill, word });
      } else if (!options.word) questions.push({ id: e.id + ':' + skill, entryId: e.id, skill });
    }
  }
  for (let i = questions.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [questions[i], questions[j]] = [questions[j], questions[i]];
  }
  // Balance skills so a larger compound library does not crowd writing out of mixed practice.
  const groups = new Map<Skill, Question[]>();
  for (const q of questions) {
    const group = groups.get(q.skill) || [];
    group.push(q);
    groups.set(q.skill, group);
  }
  const result: Question[] = [];
  while (result.length < 12 && [...groups.values()].some((g) => g.length)) {
    for (const g of groups.values()) {
      const q = g.shift();
      if (q && result.length < 12) result.push(q);
    }
  }
  return result;
}
function timeMeaningAliases(meaning: string): string[] {
  const aliases: string[] = [];
  const relative =
    /^(?:the )?(day|week|month|year) (before last|before yesterday|after next|after tomorrow)$/.exec(
      meaning,
    );
  if (relative) {
    const unit = relative[1];
    aliases.push(
      ...(relative[2].startsWith('before')
        ? [`two ${unit}s ago`, `2 ${unit}s ago`]
        : [`in two ${unit}s`, `in 2 ${unit}s`, `two ${unit}s from now`, `2 ${unit}s from now`]),
    );
  }
  const numbers = [
    'zero',
    'one',
    'two',
    'three',
    'four',
    'five',
    'six',
    'seven',
    'eight',
    'nine',
    'ten',
    'eleven',
    'twelve',
  ];
  const numeric = meaning.replace(
    /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g,
    (word) => String(numbers.indexOf(word)),
  );
  if (numeric !== meaning) aliases.push(numeric);
  const clock = /^(\d+) o[’']clock$/.exec(numeric);
  if (clock) aliases.push(`${clock[1]}:00`, clock[1]);
  const half = /^half past (\d+)$/.exec(numeric);
  if (half)
    aliases.push(`${half[1]}:30`, `${half[1]} thirty`, `${numbers[Number(half[1])]} thirty`);
  const common: Record<string, string[]> = {
    'every day': ['daily'],
    'every week': ['weekly'],
    'every month': ['monthly'],
    'every year': ['yearly', 'annually'],
    'every evening': ['every night', 'nightly'],
    tonight: ['this evening', 'this night'],
    'a.m.': ['am', 'morning'],
    'p.m.': ['pm', 'afternoon'],
  };
  return [...aliases, ...(common[meaning] || [])];
}
export function meaningAnswers(meaning: string) {
  // Don't split usage notes such as "hot (objects; liquids)" into stray answers.
  const plain = meaning.replace(/\s*\([^)]*\)/g, '').trim();
  return [
    ...new Set([meaning, plain, ...plain.split(/[;,/]/).map((s) => s.trim())].filter(Boolean)),
  ];
}
export function answerFor(e: Entry, skill: Skill, word?: string, exerciseId?: string): string[] {
  if (skill === 'conjugation') return verbExercise(e, word)?.answers ?? [];
  if (exerciseId)
    return skill === 'grammar' ? e.exercises?.find((x) => x.id === exerciseId)?.answers || [] : [];
  if (word && skill === 'reading')
    return e.compounds?.filter((c) => c.japanese === word).map((c) => c.reading) || [];
  if (skill === 'grammar') return e.exercise?.answers ?? [];
  if (skill === 'reading') return [e.reading, ...(e.kind === 'kana' && e.romaji ? [e.romaji] : [])];
  if (skill === 'recognition') return [e.japanese];
  if (skill === 'meaning')
    return [
      e.meaning,
      ...timeMeaningAliases(e.meaning),
      ...(/^someone else[’']s /i.test(e.meaning)
        ? [
            e.meaning
              .replace(/^someone else[’']s /i, '')
              .replace(/\s*\([^)]*\)/g, '')
              .trim(),
          ]
        : []),
      ...meaningAnswers(e.meaning),
    ];
  return [];
}
export function grade(e: Entry, skill: Skill, answer: string, word?: string, exerciseId?: string) {
  return answerFor(e, skill, word, exerciseId).some((a) => normalize(a) === normalize(answer));
}
export function promptFor(e: Entry, skill: Skill, word?: string) {
  if (skill === 'grammar') return e.exercise?.prompt ?? '';
  if (skill === 'recognition') return `Choose the kana for “${e.romaji || e.reading}”.`;
  if (skill === 'reading')
    return `How do you read ${word || (e.kind === 'kanji' ? e.examples[0]?.japanese || e.japanese : e.japanese)}?`;
  if (skill === 'meaning') return `What does ${e.japanese} mean?`;
  return `Write ${e.japanese} in stroke order.`;
}

// A retry appends at most one alternate per lesson, even after repeated mistakes.
export function withAlternate(queue: Question[], entry: Entry): Question[] {
  const exercise = entry.exercises?.find((x) => x.alternate);
  if (!exercise || queue.some((q) => q.entryId === entry.id && q.exerciseId === exercise.id))
    return queue;
  return [
    ...queue,
    {
      id: entry.id + ':' + exercise.id,
      entryId: entry.id,
      skill: 'grammar',
      exerciseId: exercise.id,
    },
  ];
}

// Legacy number exercises use the grammar slot but still test pronunciation.
export function isReadingQuestion(entry: Entry, skill: Skill) {
  return (
    skill === 'reading' ||
    (skill === 'grammar' && entry.kind === 'numbers' && !entry.exercises?.length)
  );
}

export function practiceRound(
  entries: Entry[],
  questions: Question[],
  type: string,
  previous = '',
  random = Math.random,
): Question[] {
  const lessonId = questions[0]?.lessonId;
  const sourceIds = lessonId ? (practiceSources as Record<string, string[]>)[lessonId] || [] : [];
  const ids = new Set([
    ...questions.map((q) => q.entryId),
    ...sourceIds,
    ...(lessonId ? [lessonId] : []),
  ]);
  const pool = entries
    .filter((e) => ids.has(e.id))
    .map((e) => ({
      ...e,
      exercises: e.exercises?.filter((ex) => type === 'all' || ex.type === type),
    }));
  const generated = makePractice(pool, [], {}, random);
  const filtered = generated.filter(
    (q) =>
      (type === 'all' && questions.some((original) => original.skill === q.skill)) ||
      pool
        .find((e) => e.id === q.entryId)
        ?.exercises?.some((ex) => ex.id === q.exerciseId && ex.type === type),
  );
  // Avoid repeating the last question immediately when another is available.
  if (filtered.length > 1 && filtered[0].id === previous) filtered.push(filtered.shift()!);
  return filtered;
}
