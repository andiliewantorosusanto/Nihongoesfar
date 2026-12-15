import { remember } from '../lib/practice/mistakes';
import { useState } from 'react';
import {
  numberGuide,
  hourGuide,
  minuteGuide,
  compoundMinuteGuide,
} from '../lib/guides/number-guide';
import { convertNumber, maximumNumber } from '../lib/guides/number-converter';
import { toRomaji } from '../lib/japanese/romaji';
import GuideTable from './GuideTable';

export default function NumbersGuide({
  view,
  romaji,
}: Readonly<{
  view: 'numbers' | 'time';
  romaji: boolean;
}>) {
  const [practice, setPractice] = useState(false);
  const [clock, setClock] = useState({ hour: 1, minute: 0 });
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState('');
  const hour = hourGuide[clock.hour - 1];
  const unit = clock.minute % 10;
  const tens = Math.floor(clock.minute / 10);
  const minuteKana =
    clock.minute === 0
      ? ''
      : unit === 0
        ? (tens === 1 ? '' : convertNumber(tens).hiragana) + 'じゅっぷん'
        : (tens ? convertNumber(tens * 10).hiragana : '') + minuteGuide[unit - 1].reading.kana;
  const kanji =
    convertNumber(clock.hour).kanji +
    '時' +
    (clock.minute ? convertNumber(clock.minute).kanji + '分' : '');
  const kana = hour.reading.kana + minuteKana;
  function nextTime() {
    setClock({ hour: 1 + Math.floor(Math.random() * 12), minute: Math.floor(Math.random() * 60) });
    setAnswer('');
    setFeedback('');
  }
  const [place, setPlace] = useState(1);
  const numberRows = numberGuide.map(({ value }) => {
    const number = value * place;
    const result = convertNumber(number);
    return {
      value: number.toLocaleString('en'),
      japanese: result.kanji,
      kana: result.hiragana,
      romaji: toRomaji(result.hiragana),
      special: numberGuide.some((row) =>
        [row.hundred, row.thousand].some(
          (reading) => reading.special && result.hiragana.includes(reading.kana),
        ),
      ),
    };
  });
  return (
    <section
      className={'numbers-guide' + (view === 'numbers' ? ' numbers-reference' : '')}
      aria-label={view === 'numbers' ? 'Numbers quick guide' : 'Time quick guide'}
    >
      {view === 'numbers' ? (
        <>
          <div className="number-place-control">
            <label htmlFor="number-place">Place value</label>
            <select
              id="number-place"
              value={place}
              onChange={(event) => setPlace(Number(event.target.value))}
            >
              {Array.from(
                { length: String(maximumNumber).length },
                (_, exponent) => 10 ** exponent,
              ).map((value) => (
                <option key={value} value={value}>
                  {value.toLocaleString('en')} · {convertNumber(value).kanji}
                </option>
              ))}
            </select>
          </div>
          <dl className="number-reference-grid" aria-label="Number readings">
            {numberRows.map((row) => (
              <div className="number-reference-item" key={row.value}>
                <dt>{row.value}</dt>
                <dd>
                  <span className="number-reference-kanji jp" lang="ja">
                    {row.japanese}
                  </span>
                  <span className={'guide-reading' + (row.special ? ' sound-change' : '')}>
                    <span className="jp" lang="ja">
                      {row.kana}
                    </span>
                    {romaji && <small>{row.romaji}</small>}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <>
          <p>
            Ask <span lang="ja">今、何時ですか。</span> Answer with the time +{' '}
            <span lang="ja">です</span>. Use 午前 for a.m., 午後 for p.m., and 半 for half past.
          </p>
          <button
            type="button"
            onClick={() => {
              setPractice(!practice);
              nextTime();
            }}
          >
            {practice ? 'Close time practice' : 'Practice time'}
          </button>
          {practice && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const normalized = answer
                  .normalize('NFKC')
                  .replace(/\s|[。．.]/g, '')
                  .replace(/です$/, '');
                const half =
                  clock.minute === 30 &&
                  [convertNumber(clock.hour).kanji + '時半', hour.half.kana].includes(normalized);
                remember(
                  {
                    skill: 'Time',
                    prompt: clock.hour + ':' + String(clock.minute).padStart(2, '0'),
                    answers: [
                      kanji,
                      kana,
                      ...(clock.minute === 30
                        ? [convertNumber(clock.hour).kanji + '時半', hour.half.kana]
                        : []),
                    ],
                    note: kana,
                  },
                  normalized === kanji || normalized === kana || half,
                );
                setFeedback(
                  normalized === kanji || normalized === kana || half
                    ? 'Correct!'
                    : `Try again. Answer: ${kanji}（${kana}）`,
                );
              }}
            >
              <h3>Write this time in kanji or hiragana</h3>
              <p className="jp">
                {clock.hour}:{String(clock.minute).padStart(2, '0')}
              </p>
              <label htmlFor="time-answer">Your answer</label>{' '}
              <input
                id="time-answer"
                lang="ja"
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                autoComplete="off"
                required
              />{' '}
              <button type="submit">Check answer</button>{' '}
              <button type="button" onClick={nextTime}>
                Next time
              </button>
              <p role="status">{feedback}</p>
            </form>
          )}
          <GuideTable
            title="Hours and half past"
            romaji={romaji}
            rows={hourGuide.map((row) => ({
              value: `${row.value}:00`,
              japanese: convertNumber(row.value).kanji + '時',
              kana: row.reading.kana,
              romaji: row.reading.romaji,
              special: row.reading.special,
            }))}
          >
            <p>
              Add <span lang="ja">半（はん）</span> after the hour for half past. Highlighted
              readings are irregular.
            </p>
          </GuideTable>
          <GuideTable
            title="Minutes"
            romaji={romaji}
            rows={minuteGuide.map((row) => ({
              value: String(row.value),
              japanese: convertNumber(row.value).kanji + '分',
              kana: row.reading.kana,
              romaji: row.reading.romaji,
              special: row.reading.special,
            }))}
          >
            <p>
              Minutes use <span lang="ja">ふん</span> or <span lang="ja">ぷん</span>. Learn the
              sound changes in the table.
            </p>
          </GuideTable>
          <GuideTable
            title="Minutes beyond ten"
            romaji={romaji}
            rows={compoundMinuteGuide.map((row) => ({
              value: String(row.value),
              japanese: convertNumber(row.value).kanji + '分',
              kana: row.reading.kana,
              romaji: row.reading.romaji,
              special: row.reading.special,
            }))}
          >
            <p>
              For 11–59 minutes, say the tens, then use the same ending as the final digit: 2, 5, 7,
              and 9 use ふん; 1, 3, 4, 6, and 8 use ぷん. The small っ stays in いっぷん, ろっぷん,
              and はっぷん. For example, 13 follows 3 (さんぷん), and 28 follows 8 (はっぷん).
            </p>
            <p>
              Exact tens use じゅっぷん: 20 is にじゅっぷん and 30 is さんじゅっぷん. Before another
              digit, keep じゅう: 21 is にじゅういっぷん. For 30 minutes past the hour, you can also
              use 半（はん）.
            </p>
          </GuideTable>
        </>
      )}
    </section>
  );
}
