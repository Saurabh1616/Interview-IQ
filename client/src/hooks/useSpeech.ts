import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechResultEvent {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionClass = new () => Recognition;
const getClass = () => {
  const w = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

const MESSAGES: Record<string, string> = {
  'not-allowed': 'Microphone access is blocked. Allow it in your browser’s site settings, or type your answer.',
  'service-not-allowed': 'This browser does not allow speech recognition here. Type your answer instead.',
  'audio-capture': 'No microphone found. Connect one, or type your answer.',
  network: 'Speech recognition lost its connection. Try again, or type your answer.',
  'language-not-supported': 'Your browser cannot transcribe this language. Type your answer instead.',
};

/** Browser transcription only. Audio is handled by the browser's speech service and never reaches our server. */
export function useSpeech(onText: (text: string) => void) {
  const supported = Boolean(getClass());
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const wanted = useRef(false);
  const handler = useRef(onText);
  useEffect(() => {
    handler.current = onText;
  });

  const stop = useCallback(() => {
    wanted.current = false;
    recognition.current?.stop();
  }, []);

  const start = useCallback(() => {
    const Class = getClass();
    if (!Class || wanted.current) return;
    const r = new Class();
    r.lang = navigator.language || 'en-US';
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let pending = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i];
        if (result.isFinal) handler.current(result[0].transcript.trim());
        else pending += result[0].transcript;
      }
      setInterim(pending);
    };
    r.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      wanted.current = false;
      setError(MESSAGES[e.error] ?? 'Speech recognition stopped. Try again, or type your answer.');
    };
    r.onend = () => {
      setInterim('');
      // Browsers end the session after a pause; carry on until the person stops it.
      if (wanted.current) {
        try {
          r.start();
          return;
        } catch {
          wanted.current = false;
        }
      }
      setListening(false);
    };
    recognition.current = r;
    wanted.current = true;
    setError(null);
    try {
      r.start();
      setListening(true);
    } catch {
      wanted.current = false;
      setError('Speech recognition could not start. Type your answer instead.');
    }
  }, []);

  useEffect(
    () => () => {
      wanted.current = false;
      recognition.current?.abort();
    },
    [],
  );
  return { supported, listening, interim, error, start, stop };
}
