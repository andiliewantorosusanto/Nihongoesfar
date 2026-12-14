import { SaveWord } from './Review';
import { keyed } from '../lib/ui/list-keys';
import type { Entry } from '../lib/content/content';
import { Sentence, Furigana, JapaneseProse } from './Reading';
export function GrammarLessons({
  entries,
  onOpen,
}: Readonly<{
  entries: Entry[];
  onOpen: (e: Entry) => void;
}>) {
  const lessonOrder = (entry: Entry) => {
    if (entry.id === 'study-present-tense') return -2;
    if (entry.id === 'study-past-tense') return -1;
    return entry.lesson?.order ?? Number.MAX_SAFE_INTEGER;
  };
  const ordered = [...entries].sort((a, b) => lessonOrder(a) - lessonOrder(b));
  return (
    <section className="grammar-course" aria-label="Grammar topics">
      {[...new Set(ordered.map((e) => e.lesson?.group || e.topic))].map((group) => (
        <section className="grammar-topic-group" key={group}>
          <h3>{group}</h3>
          <div className="lesson-list">
            {ordered
              .filter((e) => (e.lesson?.group || e.topic) === group)
              .map((e) => (
                <button className="lesson-card" key={e.id} onClick={() => onOpen(e)}>
                  <span>
                    <strong>{e.title}</strong>
                    {(!e.references?.length || e.lesson) && (
                      <span className="lesson-goal">{e.lesson?.goal || e.meaning}</span>
                    )}
                  </span>
                  <span aria-hidden="true">→</span>
                </button>
              ))}
          </div>
        </section>
      ))}
    </section>
  );
}

export function LessonIntro({
  entry,
  entries,
  furigana,
  onOpen,
  romaji = false,
}: Readonly<{
  romaji?: boolean;
  entry: Entry;
  entries: Entry[];
  furigana: boolean;
  onOpen?: (e: Entry) => void;
}>) {
  const l = entry.lesson;
  if (!l) return null;
  return (
    <section className="lesson-intro">
      <p className="eyebrow">
        LESSON {l.order} / {l.group}
      </p>
      <h3>Your goal</h3>
      <p>{l.goal}</p>
      <div className="lesson-prerequisites">
        <small>Useful first: </small>
        {l.prerequisites.length ? (
          l.prerequisites.map((id) => {
            const e = entries.find((x) => x.id === id);
            return e ? (
              <button
                className="text-button"
                key={id}
                disabled={!onOpen}
                onClick={() => onOpen?.(e)}
              >
                {e.title}
              </button>
            ) : null;
          })
        ) : (
          <span>No earlier grammar lesson needed.</span>
        )}
      </div>
      <h3>Quick recap</h3>
      <p>
        <JapaneseProse text={entry.note} show={furigana} />
      </p>
      <div className="lesson-comparison">
        <h3>A common mix-up</h3>
        <p>
          <JapaneseProse text={l.comparison} show={furigana} />
        </p>
      </div>
      <h3>See the pattern in three examples</h3>
      {keyed(l.examples).map(({ value: example, key }) => {
        const words = l.vocabulary.filter((v) => example.japanese.includes(v.text));
        return (
          <div key={key}>
            <Sentence romaji={romaji} example={example} furigana={furigana} />
            {!!words.length && (
              <details className="example-words">
                <summary>Save words from this example</summary>
                {words.map((v) => (
                  <div key={v.text}>
                    <SaveWord
                      compact
                      word={{ japanese: v.text, reading: v.reading, meaning: v.meaning, example }}
                    />
                    <span lang="ja">{v.text}</span> · {v.meaning}
                  </div>
                ))}
              </details>
            )}
          </div>
        );
      })}
      <details className="lesson-vocabulary">
        <summary>Words used in this lesson</summary>
        <dl>
          {l.vocabulary.map((v) => (
            <div key={v.text}>
              <dt lang="ja">
                <Furigana text={v.text} reading={v.reading} show={furigana} />
              </dt>
              <dd>
                {v.meaning}{' '}
                <SaveWord
                  compact
                  word={{
                    japanese: v.text,
                    reading: v.reading,
                    meaning: v.meaning,
                    example: l.examples.find((ex) => ex.japanese.includes(v.text)),
                  }}
                />
              </dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  );
}
