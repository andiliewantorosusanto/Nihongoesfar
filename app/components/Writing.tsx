import { keyed } from '../lib/ui/list-keys';
import { useRef, useState, useEffect } from 'react';
import { Play, RotateCcw, Undo2, Eye, Check } from 'lucide-react';
import strokeData from '../../public/stroke-data.json';
const strokes = strokeData.characters;
import { checkStroke, firstMismatch, type Point } from '../lib/practice/stroke-check';
type Stroke = { paths: string[]; source: string };
const allStrokes = strokes as Record<string, Stroke>;
function samplePath(ref: SVGPathElement) {
  const length = ref.getTotalLength();
  return Array.from({ length: 32 }, (_, i) => {
    const p = ref.getPointAtLength((length * i) / 31);
    return { x: p.x, y: p.y };
  });
}

export default function Writing({
  character,
  review = false,
  exercise,
  onReveal,
  onDone,
  onAssist,
}: Readonly<{
  character: string;
  review?: boolean;
  exercise?: 'Trace' | 'Copy' | 'Recall';
  onReveal?: () => void;
  onDone?: (correct: boolean) => void;
  onAssist?: () => void;
}>) {
  const data = allStrokes[character];
  const svg = useRef<SVGSVGElement>(null);
  const drawing = useRef<Point[]>([]);
  const [ink, setInk] = useState<Point[][]>([]);
  const [live, setLive] = useState<Point[]>([]);
  const guided = exercise ? exercise === 'Trace' : !review;
  const [trace, setTrace] = useState(guided);
  const [revealed, setRevealed] = useState(false);
  const [hint, setHint] = useState(false);
  const [playing, setPlaying] = useState(-1);
  const [message, setMessage] = useState('');
  const [mistake, setMistake] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  useEffect(() => {
    if (playing < 0 || !data) return;
    const t = setTimeout(() => setPlaying((p) => (p + 1 < data.paths.length ? p + 1 : -1)), 950);
    return () => clearTimeout(t);
  }, [playing, data, replayKey]);
  useEffect(() => {
    setInk([]);
    setLive([]);
    setMessage('');
    setMistake(false);
    setPlaying(-1);
    setTrace(guided);
    setRevealed(false);
    setHint(false);
  }, [character, guided]);
  if (!data)
    return (
      <div className="empty-small">
        <span className="jp big">{character}</span>
        <p>
          Verified stroke data isn’t available for this character yet. Reading and meaning practice
          are still available.
        </p>
      </div>
    );
  const point = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 109, y: ((e.clientY - r.top) / r.height) * 109 };
  };
  const finish = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!e.isPrimary || !drawing.current.length) return;
    const points = [...drawing.current, point(e)];
    drawing.current = [];
    setLive([]);
    if (exercise) {
      setInk((s) => [...s, points]);
      setMessage('');
      return;
    }
    const ref = svg.current?.querySelectorAll<SVGPathElement>('.reference-path')[ink.length];
    if (!ref) return;
    const expected = samplePath(ref);
    if (checkStroke(points, expected)) {
      setInk((s) => [...s, points]);
      setMessage(
        ink.length + 1 === data.paths.length
          ? 'Character complete. Nicely done.'
          : `Stroke ${ink.length + 1} looks good. Continue with stroke ${ink.length + 2}.`,
      );
    } else {
      setMistake(true);
      setMessage(
        `Try stroke ${ink.length + 1} again. Check its starting point, direction, and position.`,
      );
    }
  };
  function reveal() {
    if (!svg.current) return;
    const paths = Array.from(
      svg.current.querySelectorAll<SVGPathElement>('.reference-path'),
      samplePath,
    );
    const mismatch = ink.length ? firstMismatch(ink, paths) : null;
    setMessage(
      !ink.length
        ? 'Follow the stroke order, then try again from memory.'
        : ink.length > paths.length
          ? 'Too many strokes. Compare your writing with the guide.'
          : mismatch
            ? 'Check stroke ' + mismatch + ' for position, shape and direction.'
            : 'All strokes matched in order.',
    );
    setRevealed(true);
    setTrace(true);
    onReveal?.();
  }
  const line = (p: Point[]) =>
    p.map((v, i) => (i ? 'L' : 'M') + v.x.toFixed(1) + ',' + v.y.toFixed(1)).join(' ');
  return (
    <div className="writing">
      <div className="writing-meta">
        <span>
          {ink.length} / {data.paths.length} strokes
        </span>
        <span>
          {exercise ? (revealed ? 'Your ink over the guide' : exercise) : 'Guided stroke check'}
        </span>
      </div>
      <svg
        ref={svg}
        viewBox="0 0 109 109"
        className="writing-pad"
        role="img"
        aria-label={
          exercise
            ? 'Writing pad. Draw strokes in order.'
            : `Drawing pad for ${character}. Draw strokes in order.`
        }
        onPointerDown={(e) => {
          if (
            revealed ||
            !e.isPrimary ||
            playing >= 0 ||
            (!exercise && ink.length === data.paths.length)
          )
            return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = [point(e)];
          setLive(drawing.current);
        }}
        onPointerMove={(e) => {
          if (!e.isPrimary || !drawing.current.length) return;
          drawing.current = [...drawing.current, point(e)];
          setLive([...drawing.current]);
        }}
        onPointerUp={finish}
        onPointerCancel={(e) => {
          if (!e.isPrimary) return;
          drawing.current = [];
          setLive([]);
        }}
      >
        <path
          d="M54.5 0V109M0 54.5H109M0 0L109 109M109 0L0 109"
          stroke="#e3e3e3"
          strokeWidth=".4"
          strokeDasharray="2 2"
        />
        {keyed(data.paths).map(({ value: d, key }) => (
          <path
            className="reference-path"
            key={key}
            d={d}
            fill="none"
            stroke={revealed ? '#b4cdbe' : trace ? '#dddddd' : 'transparent'}
            strokeWidth="3"
            strokeLinecap="round"
          />
        ))}
        {hint && !revealed && (
          <path
            d={data.paths[0]}
            fill="none"
            stroke="#be9451"
            strokeWidth="3"
            strokeLinecap="round"
          />
        )}
        {playing >= 0 &&
          keyed(data.paths.slice(0, playing + 1)).map(({ value: d, key }, i) => (
            <path
              key={`${replayKey}-${key}`}
              d={d}
              fill="none"
              stroke={i === playing ? '#555555' : '#aaaaaa'}
              strokeWidth="3"
              strokeLinecap="round"
              pathLength="1"
              className={i === playing ? 'animated-stroke' : ''}
            />
          ))}
        {playing < 0 &&
          keyed(ink).map(({ value: p, key }) => (
            <path
              key={key}
              d={line(p)}
              fill="none"
              stroke="#333333"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        <path d={line(live)} fill="none" stroke="#333333" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      {revealed && (
        <div className="writing-result">
          <strong lang="ja">{character}</strong>
          <span>{data.paths.length} strokes</span>
        </div>
      )}
      <div className="writing-tools">
        {(!exercise || revealed) && (
          <button
            className="soft-button"
            onClick={() => {
              setPlaying(0);
              setReplayKey((k) => k + 1);
              onAssist?.();
            }}
          >
            <Play size={15} /> Replay
          </button>
        )}
        {exercise === 'Recall' && !revealed && (
          <button className="soft-button" disabled={hint} onClick={() => setHint(true)}>
            First stroke
          </button>
        )}
        {!exercise && (
          <button
            className="soft-button"
            aria-pressed={trace}
            onClick={() => {
              setTrace(!trace);
              onAssist?.();
            }}
          >
            <Eye size={15} /> Guide {trace ? 'on' : 'off'}
          </button>
        )}
        {!revealed && (
          <>
            <button
              className="icon-button"
              aria-label="Undo stroke"
              disabled={!ink.length}
              onClick={() => {
                setInk((s) => s.slice(0, -1));
                setMessage('Stroke undone.');
              }}
            >
              <Undo2 size={17} />
            </button>
            <button
              className="icon-button"
              aria-label="Clear writing"
              onClick={() => {
                setInk([]);
                setMessage('Start again from stroke 1.');
              }}
            >
              <RotateCcw size={17} />
            </button>
            {exercise && (
              <button className="primary" onClick={reveal}>
                {ink.length ? 'Check answer' : 'Show answer'}
              </button>
            )}
          </>
        )}
      </div>
      <p className="writing-feedback" aria-live="polite">
        {message ||
          (exercise
            ? 'Draw one stroke at a time, then check your answer.'
            : 'Draw one stroke at a time. Follow the correct direction.')}
      </p>
      {onDone && (
        <button
          className="primary full"
          disabled={ink.length !== data.paths.length}
          onClick={() => onDone(!mistake)}
        >
          <Check size={17} /> Finish writing
        </button>
      )}
      <small>
        Checks order, direction, and approximate shape. This is practice feedback, not calligraphy
        grading.{' '}
        <a href="/credits.html" target="_blank" rel="noreferrer">
          Stroke data credits ↗
        </a>
      </small>
    </div>
  );
}
