/** Preferencias del menú (tiempo y presupuesto). Lógica pura, sin Supabase ni React. */

export type MenuPrefs = {
  /** Minutos máximos de preparación de lunes a viernes; null = sin límite. */
  maxPrepWeekday: number | null;
  /** Minutos máximos de preparación en sábado y domingo; null = sin límite. */
  maxPrepWeekend: number | null;
  /** Euros máximos de la compra semanal; null = sin límite. */
  weeklyBudget: number | null;
};

export const NO_PREFS: MenuPrefs = { maxPrepWeekday: null, maxPrepWeekend: null, weeklyBudget: null };

/** Opciones de tiempo de la hoja de ajustes (null = sin límite). */
export const PREP_OPTIONS: (number | null)[] = [20, 30, 45, 60, null];

function positive(value: unknown): number | null {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null;
}

/** Convierte lo guardado (jsonb, JSON de AsyncStorage...) en preferencias válidas. */
export function parseMenuPrefs(raw: unknown): MenuPrefs {
  if (!raw || typeof raw !== 'object') return { ...NO_PREFS };
  const r = raw as Record<string, unknown>;
  return {
    maxPrepWeekday: positive(r.maxPrepWeekday),
    maxPrepWeekend: positive(r.maxPrepWeekend),
    weeklyBudget: positive(r.weeklyBudget),
  };
}

export function samePrefs(a: MenuPrefs, b: MenuPrefs): boolean {
  return (
    a.maxPrepWeekday === b.maxPrepWeekday &&
    a.maxPrepWeekend === b.maxPrepWeekend &&
    a.weeklyBudget === b.weeklyBudget
  );
}

/**
 * Importe escrito en el campo (admite coma decimal). Vacío = sin límite (null);
 * texto no válido o menor o igual que 0 = undefined.
 */
export function parseBudgetText(text: string): number | null | undefined {
  const t = text.trim().replace(',', '.');
  if (t === '') return null;
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return undefined;
  const n = Number(t);
  return n > 0 ? n : undefined;
}

export function budgetToText(budget: number | null): string {
  return budget === null ? '' : String(budget).replace('.', ',');
}

function euros(n: number): string {
  return `${Number.isInteger(n) ? n : n.toFixed(2).replace('.', ',')} €`;
}

export function prepText(minutes: number | null): string {
  return minutes === null ? 'Sin límite' : `${minutes} min`;
}

/** Textos de los tres chips-resumen. */
export function prefsChipLabels(p: MenuPrefs): { weekday: string; weekend: string; budget: string } {
  return {
    weekday: `⏱ Entre semana: ${p.maxPrepWeekday === null ? 'sin límite' : prepText(p.maxPrepWeekday)}`,
    weekend: `⏱ Finde: ${p.maxPrepWeekend === null ? 'sin límite' : prepText(p.maxPrepWeekend)}`,
    budget: p.weeklyBudget === null ? '€ Sin límite' : `€ Máx. ${euros(p.weeklyBudget)}`,
  };
}
