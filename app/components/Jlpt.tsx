import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Volume2 } from 'lucide-react';
import type { Entry } from '../lib/content/types';
import { n5Round, n5Sections, type Item } from '../lib/practice/jlpt';
import { SaveWord } from './Review';
import '../styles/jlpt.css';

function AudioPrompt({ text, answered }: { text: string; answered: boolean }) {
  const [failed, setFailed] = useState(!window.speechSynthesis || !window.SpeechSynthesisUtterance);
  const [opened, setOpened] = useState(false);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  function play() {
    const synth = window.speechSynthesis;
    synth.cancel();
    const line = new SpeechSynthesisUtterance(text);
    line.lang = 'ja-JP';
    line.rate = 0.9;
    const voice = synth.getVoices().find((v) => /^ja(-|_|$)/i.test(v.lang));
    if (voice) line.voice = voice;
    line.onerror = (e) => {
      if (e.error !== 'canceled' && e.error !== 'interrupted') setFailed(true);
    };
    synth.speak(line);
  }
  return (
    <>
      {!failed && (
        <button className="secondary" onClick={play}>
          <Volume2 size={17} /> Play audio
        </button>
      )}
      {failed && (
        <p role="status">
          Japanese speech unavailable. Use the transcript or enable a Japanese voice on your device.
        </p>
      )}
      {failed || answered || opened ? (
        <p lang="ja" className="jp">
          {text}
        </p>
      ) : (
        <button className="text-button" onClick={() => setOpened(true)}>
          Show transcript
        </button>
      )}
    </>
  );
}

export default function Jlpt({ entries }: { entries: Entry[] }) {
  const sections = useMemo(() => n5Sections(entries), [entries]);
  const [size, setSize] = useState(10);
  const [title, setTitle] = useState('');
  const [round, setRound] = useState<Item[]>([]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState('');
  const [misses, setMisses] = useState<Item[]>([]);
  function start(name: string, items: Item[], count?: number) {
    setTitle(name);
    setRound(n5Round(items, count));
    setIndex(0);
    setSelected('');
    setMisses([]);
    window.scrollTo(0, 0);
  }
  const item = round[index];
  if (!round.length)
    return (
      <div className="review jlpt">
        <header className="books-heading">
          <h1>JLPT N5 practice</h1>
        </header>
        <div className="review-bar">
          <p>Original practice questions. Each round shuffles questions and answers.</p>
          <select
            aria-label="Round length"
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
          >
            {[10, 25, 50, 0].map((n) => (
              <option key={n} value={n}>
                {n ? n + ' questions' : 'Full section'}
              </option>
            ))}
          </select>
        </div>
        {sections.map((section, i) => (
          <button
            key={section.title}
            className="jlpt-section"
            onClick={() => start(section.title, section.items, size || section.items.length)}
          >
            <span className="eyebrow">0{i + 1}</span>
            <span>
              <strong>{section.title}</strong>
              <small>
                {section.items.length} questions · {section.description}
              </small>
            </span>
            <ArrowRight size={18} />
          </button>
        ))}
      </div>
    );
  return (
    <div className="review jlpt">
      <div className="review-bar">
        <strong>N5 · {title}</strong>
        <button className="text-button" onClick={() => setRound([])}>
          {item ? 'End round' : 'All sections'}
        </button>
      </div>
      {!item ? (
        <section className="review-sheet" aria-live="polite">
          <p className="eyebrow">Round complete</p>
          <h2>
            {round.length - misses.length} / {round.length} correct
          </h2>
          <div className="review-controls">
            {!!misses.length && (
              <button className="primary" onClick={() => start(title, misses)}>
                Retry missed ({misses.length})
              </button>
            )}
            <button className="secondary" onClick={() => setRound([])}>
              Choose another round
            </button>
          </div>
        </section>
      ) : (
        <>
          <div className="review-bar">
            <span>
              {index + 1} / {round.length} · {item.instruction}
            </span>
            <span>{index + Number(!!selected) - misses.length} correct</span>
          </div>
          <progress
            value={index + Number(!!selected)}
            max={round.length}
            aria-label="Round progress"
          />
          <section className="jlpt-prompt" key={index} aria-live="polite">
            {item.audio ? (
              <AudioPrompt text={item.text} answered={!!selected} />
            ) : (
              <h2 className="jp" lang="ja">
                {item.text}
              </h2>
            )}
            {item.question && (
              <h3 lang="ja" className="jp">
                {item.question}
              </h3>
            )}
          </section>
          <div className="jlpt-options">
            {item.choices.map((choice, i) => (
              <button
                key={choice}
                className={
                  selected && choice === item.answer ? 'right' : selected === choice ? 'wrong' : ''
                }
                disabled={!!selected}
                onClick={() => {
                  setSelected(choice);
                  if (choice !== item.answer) setMisses([...misses, item]);
                }}
              >
                <small>{i + 1}</small>
                <span className="jp" lang="ja">
                  {choice}
                </span>
              </button>
            ))}
          </div>
          {selected && (
            <div className="jlpt-feedback" role="status">
              <strong>
                {selected === item.answer ? 'Correct' : 'Correct answer · ' + item.answer}
              </strong>
              <p>{item.explanation}</p>
              <div className="review-bar">
                {item.word && <SaveWord word={{ ...item.word, example: item.word.examples[0] }} />}
                <button
                  className="primary"
                  onClick={() => {
                    setIndex(index + 1);
                    setSelected('');
                    window.scrollTo(0, 0);
                  }}
                >
                  {index + 1 === round.length ? 'See results' : 'Next question'}{' '}
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
