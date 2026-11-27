import { useCallback, useEffect, useRef, useState } from 'react';
import { useSharedValue, withTiming } from 'react-native-reanimated';

import { MS_PER_CHAR, mouthOpenFor, pauseFor, vowelOf } from '@/lib/pucherito/mouth';

import { playBlip } from './blip';

type Options = {
  /** false: muestra el texto entero al instante, sin boca ni bip. */
  animate?: boolean;
  /** Se llama cuando termina de decir el texto (o al completarlo con un toque). */
  onDone?: () => void;
  /** Retraso antes de empezar a escribir (ms). */
  startDelay?: number;
};

/**
 * Escribe el texto letra a letra (~42 ms, con pausas en la puntuación), mueve la boca y hace
 * sonar un bip en cada vocal. La boca es un SharedValue: se anima en el hilo de UI y cambiar
 * de letra no obliga a redibujar a Pucherito (solo se actualiza el bocadillo).
 */
export function usePucheritoSpeech(text: string, { animate = true, onDone, startDelay = 250 }: Options = {}) {
  const [progress, setProgress] = useState<{ text: string; count: number }>({ text: '', count: 0 });
  const mouth = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const doneRef = useRef(onDone);

  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  const current = progress.text === text;
  const count = current ? progress.count : animate ? 0 : text.length;

  useEffect(() => {
    if (!animate) {
      mouth.set(0);
      return;
    }
    let i = 0;
    const step = () => {
      if (i >= text.length) {
        mouth.set(withTiming(0, { duration: 80 }));
        setProgress({ text, count: text.length });
        doneRef.current?.();
        return;
      }
      const ch = text[i++];
      mouth.set(withTiming(mouthOpenFor(ch), { duration: 35 }));
      setProgress({ text, count: i });
      const vowel = vowelOf(ch);
      if (vowel) playBlip(vowel);
      timer.current = setTimeout(step, MS_PER_CHAR + pauseFor(ch));
    };
    timer.current = setTimeout(step, startDelay);
    return () => {
      if (timer.current) clearTimeout(timer.current);
      mouth.set(0);
    };
  }, [text, animate, startDelay, mouth]);

  /** Completa el texto al instante. */
  const done = count >= text.length;
  const finish = useCallback(() => {
    if (done) return;
    if (timer.current) clearTimeout(timer.current);
    mouth.set(withTiming(0, { duration: 80 }));
    setProgress({ text, count: text.length });
    doneRef.current?.();
  }, [text, done, mouth]);

  return { shown: text.slice(0, count), mouth, done, finish };
}
