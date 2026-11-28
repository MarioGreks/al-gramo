/**
 * Tamaño de la letra (accesibilidad). Tres niveles que escalan toda la app.
 *
 * Los estilos de la app se calculan al importar los módulos, así que la preferencia se guarda
 * en un almacenamiento SÍNCRONO (expo-sqlite/kv-store, incluido en Expo Go) y se lee una sola vez
 * al arrancar. Cambiar el nivel exige recargar la app (ver `reloadApp`).
 * Sin dependencias de React.
 */
import Storage from 'expo-sqlite/kv-store';

export type FontScaleLevel = 'normal' | 'large' | 'xlarge';

export const FONT_SCALE_LEVELS: { level: FontScaleLevel; label: string; scale: number }[] = [
  { level: 'normal', label: 'Normal', scale: 1 },
  { level: 'large', label: 'Grande', scale: 1.15 },
  { level: 'xlarge', label: 'Muy grande', scale: 1.3 },
];

const STORAGE_KEY = 'fontScaleLevel';

export function isFontScaleLevel(value: unknown): value is FontScaleLevel {
  return FONT_SCALE_LEVELS.some((l) => l.level === value);
}

/** Factor numérico de un nivel (1 si el nivel no es válido). */
export function scaleForLevel(level: unknown): number {
  return FONT_SCALE_LEVELS.find((l) => l.level === level)?.scale ?? 1;
}

/** Nivel guardado (por defecto 'normal'). Lectura síncrona, tolerante a fallos. */
export function getFontScaleLevel(): FontScaleLevel {
  try {
    const stored = Storage.getItemSync(STORAGE_KEY);
    return isFontScaleLevel(stored) ? stored : 'normal';
  } catch {
    return 'normal';
  }
}

/** Guarda el nivel. No cambia los estilos ya calculados: hay que recargar la app. */
export function setFontScale(level: FontScaleLevel): void {
  if (!isFontScaleLevel(level)) return;
  try {
    Storage.setItemSync(STORAGE_KEY, level);
  } catch {
    // Sin almacenamiento disponible: la app sigue con el tamaño normal.
  }
}

// Se lee una vez al cargar el módulo: los estilos usan este valor fijo hasta la recarga.
const currentScale = scaleForLevel(getFontScaleLevel());

/** Escala vigente (1, 1.15 o 1.3). */
export function getFontScale(): number {
  return currentScale;
}

/** Escala un tamaño de letra o interlineado y lo redondea. */
export function fs(n: number): number {
  return Math.round(n * currentScale);
}

/** Escala moderada (la mitad del aumento) para alturas táctiles e iconos. */
export function fsm(n: number): number {
  return Math.round(n * (1 + (currentScale - 1) / 2));
}
