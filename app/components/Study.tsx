import { useContext, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, ChevronRight } from 'lucide-react';
import { DeckContext } from './Review';
import Writing from './Writing';
import { AudioPrompt } from './AudioPrompt';
import type { Entry } from '../lib/content/types';
import { shuffle, rate, wordKey, type Card } from '../lib/practice/review';
import { n5Sections, n5Round } from '../lib/practice/jlpt';
import {
  advance,
  sessions,
  forms,
  sentence,
  sentenceSet,
  daily,
  exam,
  contrasts,
  matches,
  transforms,
  writing,
  type Drill,
  type Progress,
  type Activity,
} from '../lib/practice/study';
import { mistakes, remember, changed } from '../lib/practice/mistakes';
import '../styles/study.css';

const storage = 'n5-personal-session-v1';
function restore(): Progress | null {
  try {
    const p = JSON.parse(localStorage.getItem(storage) || 'null');
    if (
      p &&
      sessions[p.session] &&
      p.activities?.length &&
      p.done?.length === p.activities.length &&
      p.missed?.length === p.activities.length
    )
      return p;
  } catch {}
  return null;
}
const modes: Record<string, string[]> = {
  Forms: [
    'Mixed',
    'Dictionary',
    'Polite',
    'Polite negative',
    'Polite past',
    'Polite past negative',
    'て-form',
    'Casual negative',
    'Casual past',
    'Casual past negative',
    'Connecting descriptions',
    'Fill a table',
    'Transform a sentence',
  ],
  Sentences: [
    'Progressive',
    'Arrange words',
    'Fill gaps',
    'Particles',
    'Translate',
    'Write your own',
  ],
  Listening: ['Comprehension', 'Dictation', 'Word meanings'],
  Writing: ['Mixed kana', 'Look-alikes', 'Write a word', 'Hiragana', 'Katakana', 'Kanji'],
};
function independent(
  page: string,
  mode: string,
  entries: Entry[],
  characters: Card[],
  session: number,
): Drill[] {
  const words = entries.filter((e) => e.kind === 'vocabulary' || e.kind === 'adjectives');
  if (page === 'Forms' && mode === 'Fill a table')
    return forms(words, ['Polite', 'Polite negative', 'Polite past', 'Polite past negative']).map(
      (q) => ({ ...q, blank: q.answers[0] }),
    );
  if (page === 'Forms')
    return mode === 'Transform a sentence' ? transforms(words) : forms(words, [mode]);
  if (page === 'Sentences') {
    if (mode === 'Particles') {
      const pool = entries.find((e) => e.id === 'study-particle-fill')!.exercises!;
      return shuffle(pool)
        .slice(0, 5)
        .map((e) => ({
          ...sentence(e),
          skill: 'Particles',
          prompt: e.particleSegments!.map((x) => x.text).join('（　）'),
        }));
    }
    return sentenceSet(
      entries,
      session,
      ['Progressive', 'tiles', 'gap', '', 'typing', 'free'][modes.Sentences.indexOf(mode)],
    );
  }
  if (page === 'Listening') {
    if (mode === 'Comprehension') return n5Round(n5Sections(entries)[2].items, 5).map(exam);
    return shuffle(words.filter((e) => e.examples[0]?.reading))
      .slice(0, 5)
      .map((w) => {
        const e = w.examples[0];
        return mode === 'Dictation'
          ? {
              skill: 'Dictation',
              prompt: 'Type the sentence in Japanese or kana',
              audio: e.japanese,
              answers: [e.japanese, e.reading],
              note: e.meaning,
            }
          : {
              skill: 'Listen for meaning',
              prompt: 'Choose the meaning',
              audio: w.reading,
              answers: [w.meaning],
              choices: shuffle([
                w.meaning,
                ...shuffle(
                  [...new Set(words.map((e) => e.meaning))].filter((m) => m !== w.meaning),
                ).slice(0, 3),
              ]),
              note: w.japanese + ' · ' + w.meaning,
            };
      });
  }
  if (page === 'Writing') {
    if (mode === 'Write a word') {
      const kana = characters.filter((c) => c.writing === 'Hiragana');
      const pool = words.filter(
        (w) =>
          w.reading.length >= 2 &&
          w.reading.length <= 5 &&
          [...w.reading].every((ch) => kana.some((c) => c.japanese === ch)),
      );
      const word = shuffle(pool)[0];
      return [...word.reading].map((ch, i) => ({
        ...writing(kana.find((c) => c.japanese === ch)!),
        audio: word.reading,
        skill: 'Write in hiragana',
        prompt: word.meaning + ' · Character ' + (i + 1) + ' of ' + word.reading.length,
      }));
    }
    const groups = ['ぬめわねれ', 'はほるろさき', 'シツソンノ', 'ウワクケフラコユ'];
    const group = shuffle(groups)[0];
    return shuffle(
      characters.filter((c) =>
        mode === 'Mixed kana'
          ? c.writing !== 'Kanji'
          : mode === 'Look-alikes'
            ? group.includes(c.japanese)
            : c.writing === mode,
      ),
    )
      .slice(0, 5)
      .map(writing);
  }
  return [];
}

function Prompt({ item, finish }: { item: Drill; finish: (ok: boolean) => Promise<void> }) {
  const [input, setInput] = useState('');
  const [tiles, setTiles] = useState<number[]>([]);
  const [shown, setShown] = useState(false);

  const [saving, setSaving] = useState(false);
  const answer = item.tiles ? tiles.map((i) => item.tiles![i]).join('') : input;
  const ok = matches(item, answer);
  const judge = item.card?.writing || item.model;
  const accept = async (correct: boolean) => {
    setSaving(true);
    try {
      await finish(correct);
    } finally {
      setSaving(false);
    }
  };
  return (
    <section className="study-prompt">
      <p className="eyebrow">{item.skill}</p>
      <h2>{item.prompt}</h2>
      {item.blank && (
        <table className="study-table">
          <tbody>
            {item.table
              ?.filter(([label]) => label.startsWith('Polite'))
              .map(([label, text]) => (
                <tr key={label}>
                  <td>{label}</td>
                  <td>{text === item.blank ? '（　）' : text}</td>
                </tr>
              ))}
          </tbody>
        </table>
      )}
      {item.audio && <AudioPrompt text={item.audio} answered={shown} />}
      {item.card?.writing ? (
        <Writing character={item.card.japanese} exercise="Recall" onReveal={() => setShown(true)} />
      ) : item.choices?.length ? (
        <div className="study-choices">
          {item.choices.map((c, i) => (
            <button
              key={i}
              className="secondary"
              disabled={shown}
              onClick={() => {
                setInput(c);
                setShown(true);
              }}
            >
              {c}
            </button>
          ))}
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!shown && answer.trim()) setShown(true);
          }}
        >
          {item.tiles ? (
            <>
              <div className="answer-tiles">
                {tiles.map((id, i) => (
                  <button
                    type="button"
                    className="tile"
                    disabled={shown}
                    key={id}
                    onClick={() => setTiles(tiles.filter((_, j) => j !== i))}
                  >
                    {item.tiles![id]}
                  </button>
                ))}
              </div>
              <div className="tiles">
                {item.tiles.map((t, i) => (
                  <button
                    type="button"
                    className="tile"
                    key={i}
                    disabled={shown || tiles.includes(i)}
                    onClick={() => setTiles([...tiles, i])}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <input
              aria-label="Your answer"
              autoComplete="off"
              value={input}
              disabled={shown}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                item.skill === 'Recall'
                  ? 'Kanji, kana or romaji'
                  : item.skill === 'Particles'
                    ? 'Particles in order, separated by spaces'
                    : 'Your answer'
              }
            />
          )}
          {!shown && (
            <div className="review-controls">
              <button className="primary" disabled={!answer.trim()}>
                {item.model ? 'Compare with model' : 'Check answer'}
              </button>
              <button className="text-button" type="button" onClick={() => setShown(true)}>
                Show answer
              </button>
            </div>
          )}
        </form>
      )}
      {shown && (
        <div className="study-answer" aria-live="polite">
          <strong>
            {judge ? 'Compare with the model' : ok ? 'Correct' : 'Check your answer'} ·{' '}
            {item.answers[0]}
          </strong>
          {answer && !ok && <p>Your answer · {answer}</p>}
          <p>{item.note}</p>
          {item.card && !item.card.writing && (
            <AudioPrompt compact text={item.card.reading || item.card.japanese} />
          )}
          {item.table && (
            <details>
              <summary>Compare forms</summary>
              <table>
                <tbody>
                  {item.table.map(([name, jp, kana]) => (
                    <tr key={name}>
                      <td>{name}</td>
                      <td>{jp}</td>
                      <td>{kana}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
          <div className="review-controls">
            {judge || (!ok && answer && !item.choices) ? (
              <>
                <button className="secondary" disabled={saving} onClick={() => accept(false)}>
                  Practice again
                </button>
                <button className="primary" disabled={saving} onClick={() => accept(true)}>
                  {judge ? 'Got it' : 'My answer also fits'}
                </button>
              </>
            ) : (
              <button className="primary" disabled={saving} onClick={() => accept(ok)}>
                Continue <ArrowRight size={16} />
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

type Props = { entries: Entry[]; characters: Card[]; page: string; go: (page: string) => void };
export default function Study({ entries, characters, page, go }: Props) {
  const deck = useContext(DeckContext)!;
  const [saved, setSaved] = useState(restore);
  const [errors, setErrors] = useState(mistakes);
  const [warning, setWarning] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const [extra, setExtra] = useState<Progress | null>(null);
  const [mode, setMode] = useState(modes[page]?.[0] || '');
  const [topic, setTopic] = useState(saved?.session || 0);
  useEffect(() => {
    const refresh = () => setErrors(mistakes());
    const fail = () => setWarning(true);
    window.addEventListener(changed, refresh);
    window.addEventListener('study-save-failed', fail);
    return () => {
      window.removeEventListener(changed, refresh);
      window.removeEventListener('study-save-failed', fail);
    };
  }, []);
  function create(index: number) {
    const checkpoint =
      (index + 1) % 7 === 0
        ? shuffle(
            n5Sections(entries).flatMap((s, i) => n5Round(s.items, i === 1 ? 4 : 3).map(exam)),
          )
        : [];
    return daily(entries, deck.cards, characters, index, Date.now(), mistakes(), checkpoint);
  }
  const available = deck.ready || !!deck.error;
  const initial = useMemo(
    () => (!saved && available && page === 'home' ? create(0) : null),
    [saved, available, page, entries],
  );
  function save(p: Progress) {
    setSaved(p);
    try {
      localStorage.setItem(storage, JSON.stringify(p));
    } catch {
      setWarning(true);
    }
  }
  function choose(index: number) {
    if (
      saved &&
      saved.done.some((n) => n > 0) &&
      saved.activities.some((a, i) => saved.done[i] < a.items.length) &&
      !confirm('Replace the unfinished session? Cards and mistakes will stay saved.')
    )
      return;
    save(create(index));
    go('home');
  }
  function open(i: number) {
    if (!saved && initial) save(initial);
    setActive(i);
    window.scrollTo(0, 0);
  }
  function practice(title: string, items: Drill[]) {
    if (!items.length) return;
    const questions = items.map((q) => ({
      ...q,
      choices: q.choices && shuffle(q.choices),
      tiles: q.tiles && shuffle(q.tiles),
    }));
    setExtra({
      session: topic,
      activities: [{ title, items: questions }],
      done: [0],
      missed: [[]],
    });
    setActive(0);
    window.scrollTo(0, 0);
  }
  const progress = extra || saved || initial;
  const next = progress?.activities.findIndex((a, i) => progress.done[i] < a.items.length) ?? -1;
  const session = progress?.session || 0;
  const day = sessions[session];
  const alert = (
    <>
      {warning && (
        <p role="alert">Browser storage unavailable. Keep this tab open to retain this session.</p>
      )}
      {deck.error && <p role="alert">{deck.error}</p>}
    </>
  );
  if (!available) return <p>Opening study…</p>;
  if (active !== null && progress) {
    const i = active;
    const block = progress.activities[i];
    const position = progress.done[i];
    const item = block.items[position];
    const missed = progress.missed[i].map((k) => block.items[k]);
    async function finish(ok: boolean) {
      if (item.card && deck.ready) {
        const current = deck.cards.find((c) => wordKey(c) === wordKey(item.card!));
        // A focused exercise can revisit a card before it is due. Don't extend its interval twice.
        if (!current || !ok || current.due <= Date.now()) {
          const result = await deck.save({
            update: rate(current || item.card, ok ? 'Good' : 'Again', Date.now()),
          });
          if (!result) return;
        }
      }
      remember(item, ok);
      const updated = advance(progress!, i, ok);
      if (extra) setExtra(updated);
      else save(updated);
      window.scrollTo(0, 0);
    }
    return (
      <div className="study review">
        {alert}
        <div className="review-bar">
          <strong>
            {block.title} · {Math.min(position + 1, block.items.length)} / {block.items.length}
          </strong>
          <button
            className="text-button"
            onClick={() => {
              setActive(null);
              setExtra(null);
            }}
          >
            {extra ? 'End practice' : 'Back to today'}
          </button>
        </div>
        <progress max={block.items.length} value={position} aria-label="Questions finished" />
        {item ? (
          <Prompt key={i + '-' + position} item={item} finish={finish} />
        ) : (
          <section className="review-sheet">
            <h2>
              {position - missed.length} / {position} correct
            </h2>
            {missed.map((m, k) => (
              <p key={k}>
                {m.prompt} → {m.answers[0]}
              </p>
            ))}
            <div className="review-controls">
              {!!missed.length && (
                <button className="secondary" onClick={() => practice('Retry', shuffle(missed))}>
                  Retry missed
                </button>
              )}
              {!extra && next >= 0 ? (
                <button className="primary" onClick={() => open(next)}>
                  Next · {progress.activities[next].title}
                </button>
              ) : (
                <button
                  className="primary"
                  onClick={() => {
                    setActive(null);
                    setExtra(null);
                  }}
                >
                  Done
                </button>
              )}
            </div>
          </section>
        )}
      </div>
    );
  }
  const heading = (s: string) => (
    <header className="books-heading">
      <h1>{s}</h1>
    </header>
  );
  if (page === 'Study plan')
    return (
      <div className="study review">
        {heading(page)}
        {alert}
        <p>Choose a session. Continue at your own pace, even if you missed a day.</p>
        {sessions.map((d, i) => (
          <button
            className="study-row"
            key={d.title}
            disabled={!available}
            onClick={() => (i === session ? go('home') : choose(i))}
          >
            <span>{i + 1}</span>
            <span>
              {d.title}
              <small>{d.goal}</small>
            </span>
            {i === session ? 'Today' : d.kanji.join(' ')}
          </button>
        ))}
      </div>
    );
  if (page === 'Mistakes')
    return (
      <div className="study review">
        {heading(page)}
        {alert}
        <p>
          {errors.length
            ? 'Recall each answer on two later days to clear it.'
            : 'No mistakes saved yet. Missed questions will appear here.'}
        </p>
        {!!errors.length && (
          <button
            className="primary"
            onClick={() =>
              practice(
                page,
                shuffle(errors).map((m) => m.item),
              )
            }
          >
            Review mistakes · {errors.length}
          </button>
        )}
        {errors.map(({ item }, i) => (
          <button className="study-row" key={i} onClick={() => practice(page, [item])}>
            <span>{i + 1}</span>
            <span>
              {item.prompt}
              <small>{item.skill}</small>
            </span>
            <ChevronRight size={16} />
          </button>
        ))}
      </div>
    );
  if (modes[page])
    return (
      <div className="study review">
        {heading(page)}
        {alert}
        <section className="review-sheet">
          <h2>{page === 'Sentences' ? sessions[topic].goal : 'Choose a drill'}</h2>
          <div className="review-controls">
            {page === 'Sentences' && (
              <select
                aria-label="Sentence topic"
                value={topic}
                onChange={(e) => setTopic(+e.target.value)}
              >
                {sessions.map((s, i) => (
                  <option value={i} key={i}>
                    {s.title}
                  </option>
                ))}
              </select>
            )}
            <select aria-label="Exercise" value={mode} onChange={(e) => setMode(e.target.value)}>
              {modes[page].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <button
              className="primary"
              disabled={!available}
              onClick={() => practice(page, independent(page, mode, entries, characters, topic))}
            >
              Start practice <ArrowRight size={16} />
            </button>
          </div>
        </section>
      </div>
    );
  if (!progress)
    return (
      <div className="study review">
        {alert}
        <p>Opening today’s study…</p>
      </div>
    );
  const lessonWords = day.words.map((word) =>
    entries.find(
      (e) => (e.kind === 'vocabulary' || e.kind === 'adjectives') && e.japanese === word,
    )!,
  );
  const rows = (a: Activity, i: number) => {
    const complete = a.items.length === progress.done[i];
    return (
      <button className="study-row" key={a.title} disabled={complete} onClick={() => open(i)}>
        <span>{complete ? <Check size={16} /> : String(i + 1).padStart(2, '0')}</span>
        <span>
          {a.title}
          <small>
            {a.title === 'Kanji'
              ? day.kanji.join(' · ')
              : a.title === 'Vocabulary'
                ? day.words.join(' · ')
                : a.title === 'Forms'
                  ? day.targets.join(' · ')
                  : ''}
          </small>
        </span>
        <span>
          {progress.done[i]} / {a.items.length} <ChevronRight size={15} />
        </span>
      </button>
    );
  };
  return (
    <div className="study review">
      {alert}
      <header className="books-heading review-bar">
        <h1>
          Today <span lang="ja">今日</span>
        </h1>
        <button className="text-button" onClick={() => go('Study plan')}>
          Study plan →
        </button>
      </header>
      <section className="study-focus">
        <p className="eyebrow">
          Session {session + 1} / {sessions.length} · About 30 min
        </p>
        <h2>{next < 0 ? 'Session complete' : day.title}</h2>
        <p>{day.goal}</p>
        {next < 0 ? (
          <button className="primary" onClick={() => choose((session + 1) % sessions.length)}>
            Next · {sessions[(session + 1) % sessions.length].title}
          </button>
        ) : (
          <button className="primary" onClick={() => open(next)}>
            {progress.done.some(Boolean) ? 'Continue' : 'Start studying'} <ArrowRight size={16} />
          </button>
        )}
      </section>
      <details className="study-preview">
        <summary>Preview today’s words and grammar</summary>
        {lessonWords.map((e) => (
          <p key={e.id}>
            <AudioPrompt compact text={e.reading} />
            <b lang="ja">{e.japanese}</b> · {e.reading} · {e.meaning}
          </p>
        ))}
        {day.topics.map((id) => {
          const e = entries.find((t) => t.id === id)!;
          return (
            <div key={id}>
              <h3>{e.title}</h3>
              <p>{e.note}</p>
              {e.examples[0] && (
                <p>
                  <AudioPrompt compact text={e.examples[0].japanese} />
                  {e.examples[0].japanese} · {e.examples[0].meaning}
                </p>
              )}
            </div>
          );
        })}
      </details>
      {progress.activities.map(rows)}
      <div className="review-bar">
        <button className="text-button" onClick={() => go('Mistakes')}>
          Mistakes · {errors.length}
        </button>
        <button
          className="text-button"
          onClick={() =>
            practice(
              'Confusing words',
              shuffle(contrasts).map((q) => ({ ...q, choices: shuffle(q.choices) })),
            )
          }
        >
          Confusing words
        </button>
        <button className="text-button" onClick={() => go('books')}>
          Browse books →
        </button>
      </div>
    </div>
  );
}
