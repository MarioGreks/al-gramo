import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import { isBeepEnabled } from './usePucheritoSettings';

// Velocidad de reproducción por vocal: sin corregir el tono, cambia la nota del bip.
const RATE: Record<string, number> = { a: 0.93, e: 1.07, i: 1.21, o: 0.84, u: 0.77 };
// Varios reproductores en rueda: las vocales llegan cada ~40 ms y uno solo se pisaría.
const POOL_SIZE = 4;

let pool: AudioPlayer[] = [];
let next = 0;
let started = false;

/** Prepara el audio (suena aunque el móvil esté en silencio) y los reproductores. */
export function preloadBlip() {
  if (started) return;
  started = true;
  setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' }).catch((e) =>
    console.warn('Pucherito: no se pudo preparar el audio', e),
  );
  try {
    pool = Array.from({ length: POOL_SIZE }, () => {
      const p = createAudioPlayer(require('../../../assets/sounds/blip.wav'));
      p.volume = 1;
      return p;
    });
  } catch (e) {
    console.warn('Pucherito: no se pudo cargar el bip', e);
    pool = [];
  }
}

/** Reproduce un bip corto para una vocal (a, e, i, o, u), si no está silenciado en Casa. */
export function playBlip(vowel: string) {
  if (!isBeepEnabled()) return;
  preloadBlip();
  if (!pool.length) return;
  const p = pool[next];
  next = (next + 1) % pool.length;
  try {
    p.setPlaybackRate((RATE[vowel] ?? 1) * (0.97 + Math.random() * 0.06));
  } catch {
    // Si la plataforma no deja cambiar la velocidad, suena con su tono normal.
  }
  try {
    p.seekTo(0).catch(() => {});
    p.play();
  } catch (e) {
    console.warn('Pucherito: fallo al reproducir el bip', e);
  }
}
