import { writing } from '../lib/practice/study';
import { remember } from '../lib/practice/mistakes';
import { useContext, useState, useRef } from 'react';
import { DeckContext } from './Review';
import Writing from './Writing';
import { interval, rate, ratings, shuffle } from '../lib/practice/review';
import type { WritingCard, Script } from '../lib/practice/writing-review';
import { toRomaji } from '../lib/japanese/romaji';

type Exercise = 'Trace' | 'Copy' | 'Recall';
export default function WritingRound({
  cards,
  initial,
  close,
}: {
  cards: WritingCard[];
  initial: Script | 'Due';
  close: () => void;
}) {
  const { busy, error, save, now, ready } = useContext(DeckContext)!;
  const [limit, setLimit] = useState(5);
  const [exercise, setExercise] = useState<Exercise>('Recall');
  const [group, setGroup] = useState(initial);
  const [queue, setQueue] = useState<WritingCard[]>([]);
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const due = cards.filter((c) => c.due > 0 && c.due <= now);
  const pool = group === 'Due' ? due : cards.filter((c) => c.writing === group);
  const card = queue[index];
  function advance() {
    setShown(false);
    setIndex(index + 1);
    top.current?.closest('dialog')?.scrollTo(0, 0);
  }
  if (!queue.length)
    return (
      <section className="writing-setup">
        <h2>Writing practice</h2>
        <label>
          Characters
          <select value={group} onChange={(e) => setGroup(e.target.value as typeof group)}>
            <option value="Due">Due for writing · {due.length}</option>
            {(['Hiragana', 'Katakana', 'Kanji'] as const).map((s) => (
              <option key={s} value={s}>
                {s} · {cards.filter((c) => c.writing === s).length}
              </option>
            ))}
          </select>
        </label>
        <label>
          Round size
          <select value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
            <option value={5}>5 characters</option>
            <option value={10}>10 characters</option>
            <option value={0}>All characters</option>
          </select>
        </label>
        <fieldset>
          <legend>Practice mode</legend>
          {(['Recall', 'Copy', 'Trace'] as const).map((m) => (
            <label key={m}>
              <input
                type="radio"
                name="exercise"
                checked={exercise === m}
                onChange={() => setExercise(m)}
              />
              <span>
                {m}
                <small>
                  {m === 'Recall'
                    ? 'Write from a sound or meaning.'
                    : m === 'Copy'
                      ? 'Look at the character above the pad.'
                      : 'Follow the strokes on the pad.'}
                </small>
              </span>
            </label>
          ))}
        </fieldset>
        <p>
          {exercise === 'Recall'
            ? 'Rate each attempt to schedule your next writing review. Reading progress stays separate.'
            : 'Guided practice leaves your review schedule unchanged.'}
        </p>
        {error && <p role="alert">{error}</p>}
        {!pool.length && <p>Nothing due. Choose a script to practice anytime.</p>}
        <button
          className="primary full"
          disabled={!pool.length || (exercise === 'Recall' && !ready)}
          onClick={() => setQueue(shuffle(pool).slice(0, limit || pool.length))}
        >
          Start writing · {Math.min(limit || pool.length, pool.length)}
        </button>
      </section>
    );
  if (!card)
    return (
      <section>
        <h2>Round complete</h2>
        <p>
          You practiced {index} {index === 1 ? 'character' : 'characters'}.
        </p>
        <button className="primary" onClick={close}>
          Done
        </button>
      </section>
    );
  const kanji = card.writing === 'Kanji';
  return (
    <div ref={top} className="writing-round">
      <p className="eyebrow">
        {card.writing} · {index + 1} / {queue.length}
      </p>
      <h2>{kanji ? card.meaning : card.reading}</h2>
      {kanji && (
        <p>
          {card.reading} · {toRomaji(card.reading)}
        </p>
      )}
      {exercise === 'Copy' && !shown && (
        <div className="writing-model" lang="ja">
          {card.japanese}
        </div>
      )}
      <Writing
        key={card.japanese}
        character={card.japanese}
        exercise={exercise}
        onReveal={() => setShown(true)}
      />
      {shown &&
        (exercise === 'Recall' ? (
          <>
            <p>How well did you remember it?</p>
            <div className="review-ratings">
              {ratings.map((r) => (
                <button
                  className="secondary"
                  key={r}
                  disabled={busy}
                  onClick={async () => {
                    if (await save({ update: rate(card, r, Date.now()) })) {
                      remember(writing(card), r !== 'Again');
                      advance();
                    }
                  }}
                >
                  {r}
                  <small>{interval(card.days, r).label}</small>
                </button>
              ))}
            </div>
            {error && <p role="alert">{error}</p>}
          </>
        ) : (
          <button className="primary full" onClick={advance}>
            {index + 1 === queue.length ? 'Finish' : 'Next character'}
          </button>
        ))}
    </div>
  );
}
