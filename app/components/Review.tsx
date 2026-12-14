import { createContext, useContext, useEffect, useState, useRef } from 'react';
import { Bookmark, Plus, Trash2, ArrowRight } from 'lucide-react';
import {
  canRead,
  dueCards,
  interval,
  newCard,
  parseBackup,
  rate,
  ratings,
  wordKey,
  type Card,
  type Mode,
  type Word,
} from '../lib/practice/review';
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
        onClick={() => deck.save({ add: [newCard(word, Date.now())] })}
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
  const recall = mode === 'Recall';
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
          {recall
            ? 'What’s the Japanese word?'
            : mode === 'Reading'
              ? 'How do you read this?'
              : 'What does this mean?'}
        </p>
        <h2 className={recall ? '' : 'jp'} lang={recall ? 'en' : 'ja'}>
          {recall ? card.meaning : card.japanese}
        </h2>
        {mode === 'Recognition' && canRead(card) && <p lang="ja">{card.reading}</p>}
        {!shown ? (
          <button className="primary" onClick={() => setShown(true)}>
            Show answer
          </button>
        ) : (
          <>
            <div className="review-answer">
              {recall && (
                <h2 className="jp" lang="ja">
                  {card.japanese}
                </h2>
              )}
              {card.reading && (
                <p>
                  {card.reading} · {toRomaji(card.reading)}
                </p>
              )}
              {!recall && <h3>{card.meaning}</h3>}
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

function exportCards(cards: Card[]) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify({ version: 1, cards }, null, 2)], { type: 'application/json' }),
  );
  link.download = 'nihongo-review.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export default function Review({
  onWriting,
  characters,
}: {
  onWriting: () => void;
  characters: Card[];
}) {
  const { cards: all, keys, ready, error, busy, save, now } = useContext(DeckContext)!;
  const cards = all.filter((c) => !c.writing);
  const writing = all.filter((c) => c.writing).sort((a, b) => a.due - b.due);
  const writingDue = writing.filter((c) => c.due <= now).length;
  const [mode, setMode] = useState<Mode>('Recognition');
  const [queue, setQueue] = useState<Card[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState('');
  const file = useRef<HTMLInputElement>(null);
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
                setMessage('');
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
        <button
          className="secondary"
          disabled={!ready}
          onClick={() => {
            setAdding(!adding);
            setMessage('');
          }}
        >
          {adding ? (
            'Cancel'
          ) : (
            <>
              <Plus size={15} />
              Add word
            </>
          )}
        </button>
      </header>
      {error && <p role="alert">{error}</p>}
      {adding && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget);
            const card = newCard(
              {
                japanese: String(fields.get('japanese')),
                reading: String(fields.get('reading')),
                meaning: String(fields.get('meaning')),
              },
              Date.now(),
            );
            if (!card.japanese || !card.meaning) return setMessage('Enter a word and its meaning.');
            if (keys.has(wordKey(card)))
              return setMessage('This word and reading are already saved.');
            if (await save({ add: [card] })) {
              setAdding(false);
              setQuery('');
              setMessage('Saved ' + card.japanese + ' to review.');
            }
          }}
        >
          <label>
            Japanese
            <input name="japanese" placeholder="寒い" required />
          </label>
          <label>
            Reading (optional)
            <input name="reading" placeholder="さむい" />
          </label>
          <label>
            Meaning
            <input name="meaning" placeholder="Cold (weather)" required />
          </label>
          <button className="primary" disabled={busy}>
            Save word
          </button>
        </form>
      )}
      {message && <p role="status">{message}</p>}
      <section className="review-sheet">
        <p className="eyebrow">Today’s review</p>
        <h2>
          {!ready
            ? 'Loading…'
            : !cards.length
              ? 'Save your first word'
              : due.length
                ? due.length + (due.length === 1 ? ' word due' : ' words due')
                : next
                  ? 'All caught up'
                  : 'No reading cards'}
        </h2>
        <p>
          {!cards.length
            ? 'Open a word and choose “Save to review”, or add a word from your last test.'
            : !next
              ? 'Add a reading that differs from the Japanese spelling.'
              : !due.length
                ? 'Next review · ' + dueLabel(next.due, now)
                : 'Choose what to recall. All modes share one schedule per word.'}
        </p>
        {!!cards.length && (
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
            <button
              className="primary"
              disabled={!due.length || busy}
              onClick={() => {
                setQueue(due);
                setMessage('');
                window.scrollTo(0, 0);
              }}
            >
              Start review <ArrowRight size={16} />
            </button>
          </div>
        )}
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
      <div className="review-backup">
        <p>
          Saved only in this browser. Export a backup before clearing site data or switching
          devices. Import keeps existing cards and schedules.
        </p>
        <button className="secondary" disabled={!all.length} onClick={() => exportCards(all)}>
          Export JSON
        </button>{' '}
        <button
          className="secondary"
          disabled={!ready || busy}
          onClick={() => file.current?.click()}
        >
          Import JSON
        </button>
        <input
          hidden
          ref={file}
          type="file"
          accept=".json,application/json"
          onChange={async (e) => {
            const selected = e.target.files?.[0];
            e.target.value = '';
            if (!selected) return;
            try {
              const incoming = parseBackup(await selected.text());
              if (
                incoming.some(
                  (c) =>
                    c.writing &&
                    !characters.some((x) => x.writing === c.writing && x.japanese === c.japanese),
                )
              )
                throw new Error('Unknown character');
              const result = await save({ add: incoming });
              if (result) setMessage('Cards added: ' + (result.length - all.length));
            } catch {
              setMessage('Invalid backup. Choose a JSON file exported from Review.');
            }
            window.scrollTo(0, 0);
          }}
        />
      </div>
    </div>
  );
}
