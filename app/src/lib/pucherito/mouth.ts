/** Lógica pura del habla de Pucherito: apertura de boca por letra y pausas de puntuación. */

const OPEN: Record<string, number> = { a: 1, o: 0.85, e: 0.7, u: 0.5, i: 0.45 };

/** Minúscula y sin tildes ni diéresis (conserva la ñ como consonante). */
export function normalizeChar(ch: string): string {
  const base = ch.toLowerCase();
  if (base === 'ñ') return 'ñ';
  return base.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Vocal sin tildes ('a', 'e', 'i', 'o', 'u') o null si la letra no es vocal. */
export function vowelOf(ch: string): string | null {
  const n = normalizeChar(ch);
  return OPEN[n] !== undefined ? n : null;
}

/** Apertura de la boca (0 cerrada, 1 muy abierta) para una letra: vocal según su sonido, consonante .25, resto 0. */
export function mouthOpenFor(ch: string): number {
  const n = normalizeChar(ch);
  if (OPEN[n] !== undefined) return OPEN[n];
  if (/^[a-zñ]$/.test(n)) return 0.25;
  return 0;
}

/** Pausa extra (ms) tras un carácter: 160 en coma y 320 en . ! ? … (también ; y :). */
export function pauseFor(ch: string): number {
  if (ch === ',') return 160;
  if (/[.;:!?…]/.test(ch)) return 320;
  return 0;
}

/** Milisegundos por letra al escribir. */
export const MS_PER_CHAR = 42;
