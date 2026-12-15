import { useEffect, useState, useRef } from 'react';
import { Volume2 } from 'lucide-react';
export function AudioPrompt({
  text,
  answered,
  compact = false,
}: {
  text: string;
  answered?: boolean;
  compact?: boolean;
}) {
  const [failed, setFailed] = useState(
    typeof window === 'undefined' || !window.speechSynthesis || !window.SpeechSynthesisUtterance,
  );
  const [opened, setOpened] = useState(false);
  const playing = useRef(false);
  useEffect(
    () => () => {
      if (playing.current) window.speechSynthesis?.cancel();
    },
    [text],
  );
  function play() {
    const synth = window.speechSynthesis;
    synth.cancel();
    const line = new SpeechSynthesisUtterance(text);
    line.lang = 'ja-JP';
    line.rate = 0.9;
    const voice = synth.getVoices().find((v) => /^ja(-|_|$)/i.test(v.lang));
    if (voice) line.voice = voice;
    playing.current = true;
    line.onend = () => {
      playing.current = false;
    };
    line.onerror = (e) => {
      playing.current = false;
      if (e.error !== 'canceled' && e.error !== 'interrupted') setFailed(true);
    };
    synth.speak(line);
  }
  if (compact && failed) return null;
  return (
    <>
      {!failed && (
        <button
          type="button"
          className={compact ? 'icon-button' : 'secondary'}
          title="Play Japanese"
          aria-label="Play Japanese"
          onClick={play}
        >
          <Volume2 size={17} />
          {!compact && ' Play audio'}
        </button>
      )}
      {failed && (
        <p role="status">
          Japanese speech unavailable. Use the transcript or enable a Japanese voice on your device.
        </p>
      )}
      {compact ? null : failed || answered || opened ? (
        <p lang="ja" className="jp">
          {text}
        </p>
      ) : (
        <button type="button" className="text-button" onClick={() => setOpened(true)}>
          Show transcript
        </button>
      )}
    </>
  );
}
