import { AudioPrompt } from './AudioPrompt';
import { matches, recall } from '../lib/practice/study';
import { remember } from '../lib/practice/mistakes';
import { createContext, useContext, useEffect, useState } from 'react';
import { Bookmark, Trash2, ArrowRight } from 'lucide-react';
import {
  canRead,
  newWordRound,
  roundSize,
  unseenWords,
  type WordSource,
  dueCards,
  interval,
  newCard,
  rate,
  ratings,
  wordKey,
  type Card,
  type Mode,
  type Word,
} from '../lib/practice/review';
import type { Entry } from '../lib/content/types';
import { accessDeck, type Change } from '../lib/practice/review-store';
import { toRomaji } from '../lib/japanese/romaji';

export function useDeck() {
  const [cards, setCards] = useState<Card[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now);
  async function save(change?: Change) {
    setBusy(true);
    try {
      const result = await accessDeck(change);
      setCards(result);
      setReady(true);
      setNow(Date.now());
      setError('');
      return result;
    } catch {
      setError('Could not access your review cards. Check browser storage and try again.');
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void save();
    const timer = setInterval(() => setNow(Date.now()), 10000);
    const refresh = () => void save();
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  return { cards, keys: new Set(cards.map(wordKey)), ready, busy, error, save, now };
}
export const DeckContext = createContext<ReturnType<typeof useDeck> | null>(null);

export function SaveWord({ word, compact = false }: { word: Word; compact?: boolean }) {
  const deck = useContext(DeckContext);
  if (!deck) return null;
  const saved = deck.keys.has(wordKey(word));
  const label = saved ? 'Saved to review' : 'Save to review';
  return (
    <>
      <button
        className={compact ? 'icon-button' : 'secondary'}
        aria-label={label + ' · ' + word.japanese}
        title={label}
        disabled={saved || deck.busy || !deck.ready}
        onClick={() => deck.save({ add: newCard(word, Date.now()) })}
      >
        <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />
        {!compact && label}
      </button>
      {!compact && deck.error && <p role="alert">{deck.error}</p>}
    </>
  );
}

function dueLabel(time: number, now: number) {
  if (time <= now) return 'Due now';
  if (time - now < 3600000) return 'In ' + Math.ceil((time - now) / 60000) + ' min';
  return new Date(time).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function Round({ queue, mode, close }: { queue: Card[]; mode: Mode; close: () => void }) {
  const { save, busy, error } = useContext(DeckContext)!;
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(false);
  const [typed, setTyped] = useState('');
  const card = queue[index];
  if (!card)
    return (
      <section className="review-sheet">
        <h2>Round complete</h2>
        <p>
          You reviewed {queue.length} {queue.length === 1 ? 'word' : 'words'}.
        </p>
        <button className="primary" onClick={close}>
          Back to review
        </button>
      </section>
    );
  const isRecall = mode === 'Recall';
  return (
    <>
      <div className="review-bar">
        <span>
          {mode} · {index + 1} / {queue.length}
        </span>
        <button className="text-button" onClick={close}>
          End review
        </button>
      </div>
      <section className="review-sheet" aria-live="polite">
        <p>
          {isRecall
            ? 'What’s the Japanese word?'
            : mode === 'Reading'
              ? 'How do you read this?'
              : 'What does this mean?'}
        </p>
        <h2 className={isRecall ? '' : 'jp'} lang={isRecall ? 'en' : 'ja'}>
          {isRecall ? card.meaning : card.japanese}
        </h2>
        {mode === 'Recognition' && canRead(card) && <p lang="ja">{card.reading}</p>}
        {!shown ? (
          <form
            className="review-controls"
            onSubmit={(e) => {
              e.preventDefault();
              setShown(true);
            }}
          >
            {isRecall && (
              <input
                aria-label="Japanese recall"
                placeholder="Kanji, kana or romaji"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
              />
            )}
            <button className="primary">{typed ? 'Check answer' : 'Show answer'}</button>
          </form>
        ) : (
          <>
            <div className="review-answer">
              {typed && (
                <p role="status">
                  {matches(recall(card), typed) ? 'Correct' : 'Compare your answer · ' + typed}
                </p>
              )}
              <AudioPrompt compact text={card.reading || card.japanese} />
              {isRecall && (
                <h2 className="jp" lang="ja">
                  {card.japanese}
                </h2>
              )}
              {card.reading && (
                <p>
                  {card.reading} · {toRomaji(card.reading)}
                </p>
              )}
              {!isRecall && <h3>{card.meaning}</h3>}
              {card.example && (
                <p>
                  <span lang="ja">{card.example.japanese}</span>
                  <br />
                  {card.example.meaning}
                </p>
              )}
            </div>
            <div className="review-ratings">
              {ratings.map((r) => (
                <button
                  className="secondary"
                  key={r}
                  disabled={busy}
                  onClick={async () => {
                    if (await save({ update: rate(card, r, Date.now()) })) {
                      remember(
                        recall(card, mode),
                        r !== 'Again' && (!typed || matches(recall(card), typed)),
                      );
                      setTyped('');
                      setShown(false);
                      setIndex(index + 1);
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
        )}
      </section>
    </>
  );
}

export default function Review({
  entries,
  onMistakes,
  onWriting,
}: {
  entries: Entry[];
  onMistakes: () => void;
  onWriting: () => void;
}) {
  const { cards: all, keys, ready, error, busy, save, now } = useContext(DeckContext)!;
  const cards = all.filter((c) => !c.writing);
  const writing = all.filter((c) => c.writing).sort((a, b) => a.due - b.due);
  const writingDue = writing.filter((c) => c.due <= now).length;
  const [mode, setMode] = useState<Mode>('Recognition');
  const [queue, setQueue] = useState<Card[] | null>(null);
  const [source, setSource] = useState<WordSource>('all');
  const pool = unseenWords(entries, keys, mode, source);
  const count = Math.min(roundSize, pool.length);
  function start(round: Card[]) {
    setQueue(round);
    window.scrollTo(0, 0);
  }
  const [query, setQuery] = useState('');
  const due = dueCards(cards, mode, now);
  const next = cards
    .filter((c) => mode !== 'Reading' || canRead(c))
    .sort((a, b) => a.due - b.due)[0];
  const matches = cards.filter((c) =>
    [c.japanese, c.reading, c.meaning, toRomaji(c.reading)].some((t) =>
      t.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  );
  function renderCards(matches: Card[]) {
    return matches
      .sort((a, b) => a.due - b.due)
      .map((c) => (
        <div className="review-row" key={wordKey(c)}>
          <div>
            <strong lang="ja">{c.japanese}</strong> <small>{c.reading}</small>
            <p>{c.meaning}</p>
          </div>
          <small>{dueLabel(c.due, now)}</small>
          <button
            className="icon-button"
            disabled={busy}
            aria-label={(c.writing ? 'Remove writing schedule for ' : 'Remove ') + c.japanese}
            onClick={() => {
              if (
                confirm(
                  c.writing
                    ? 'Remove the writing schedule for ' + c.japanese + '?'
                    : 'Remove ' + c.japanese + ' and its review schedule?',
                )
              ) {
                void save({ remove: wordKey(c) });
              }
            }}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ));
  }
  if (queue)
    return (
      <div className="review">
        <Round queue={queue} mode={mode} close={() => setQueue(null)} />
      </div>
    );
  return (
    <div className="review">
      <header className="books-heading review-bar">
        <h1>
          Review <span lang="ja">復習</span>
        </h1>
        <button className="text-button" onClick={onMistakes}>
          Review mistakes →
        </button>
      </header>
      {error && <p role="alert">{error}</p>}
      <section className="review-sheet">
        <p className="eyebrow">Today’s review</p>
        <h2>
          {!ready
            ? 'Loading…'
            : due.length
              ? due.length + (due.length === 1 ? ' word due' : ' words due')
              : cards.length
                ? 'All caught up'
                : 'Notebook flashcards'}
        </h2>
        <p>
          {due.length
            ? 'Review your saved words first, or try a new set.'
            : next
              ? 'Next review · ' + dueLabel(next.due, now)
              : 'Rate each word to save it for review.'}
        </p>
        <div className="review-controls">
          <select
            aria-label="Review mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as Mode)}
          >
            <option value="Recognition">Recognition · Meaning</option>
            <option value="Recall">Recall · Japanese</option>
            <option value="Reading">Reading · Kana</option>
          </select>
          {!!due.length && (
            <button className="primary" disabled={busy} onClick={() => start(due)}>
              Start review <ArrowRight size={16} />
            </button>
          )}
        </div>
        <div className="review-controls">
          <select
            aria-label="New word source"
            value={source}
            onChange={(e) => setSource(e.target.value as WordSource)}
          >
            <option value="all">Vocabulary + adjectives</option>
            <option value="vocabulary">Vocabulary</option>
            <option value="adjectives">Adjectives</option>
          </select>
          <button
            className={due.length ? 'secondary' : 'primary'}
            disabled={!ready || busy || !count}
            onClick={() => start(newWordRound(pool, Date.now()))}
          >
            {count ? 'Study ' + count + (count === 1 ? ' new word' : ' new words') : 'No new words'}
            {!!count && <ArrowRight size={16} />}
          </button>
        </div>
        {mode === 'Reading' && <p>Only words with a separate kana reading appear here.</p>}
      </section>
      <div className="review-bar">
        <div>
          <h2>Writing · {writingDue} due</h2>
          <p>
            {writing.length
              ? writing.length +
                ' scheduled' +
                (!writingDue ? ' · Next review ' + dueLabel(writing[0].due, now) : '')
              : 'Practice kana and kanji from memory.'}
          </p>
        </div>
        <button className="secondary" onClick={onWriting}>
          Writing practice
        </button>
      </div>
      {!!writing.length && (
        <details className="writing-schedules">
          <summary>Writing schedules</summary>
          {renderCards(writing)}
        </details>
      )}
      <div className="review-bar">
        <h2>My words · {cards.length}</h2>
        {!!cards.length && (
          <input
            type="search"
            aria-label="Search saved words"
            placeholder="Search saved words…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        )}
      </div>
      {!matches.length && !!cards.length && <p>No matching words.</p>}
      {renderCards(matches)}
      <p className="review-storage">Cards and progress save automatically in this browser.</p>
    </div>
  );
}
