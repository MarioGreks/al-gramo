/** Fechas de menú: todo en zona local, formato 'YYYY-MM-DD'. */

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** Date local -> 'YYYY-MM-DD'. */
export function toDateString(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 'YYYY-MM-DD' -> Date local a las 12:00 (evita saltos por cambio de hora). */
export function parseDateString(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

/** Suma días a una fecha 'YYYY-MM-DD'. */
export function addDays(value: string, days: number): string {
  const d = parseDateString(value);
  d.setDate(d.getDate() + days);
  return toDateString(d);
}

/** Lunes de la semana de `date` (por defecto hoy), en zona local. */
export function weekStart(date: Date = new Date()): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0);
  const offset = (d.getDay() + 6) % 7; // lunes = 0 ... domingo = 6
  d.setDate(d.getDate() - offset);
  return toDateString(d);
}

/** Las 7 fechas de la semana que empieza en `start` (lunes a domingo). */
export function weekDays(start: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** "Semana del 1 al 7 de diciembre" o "Semana del 29 de diciembre al 4 de enero". */
export function formatWeekRange(start: string): string {
  const first = parseDateString(start);
  const last = parseDateString(addDays(start, 6));
  const firstMonth = MONTHS[first.getMonth()];
  const lastMonth = MONTHS[last.getMonth()];
  if (first.getMonth() === last.getMonth()) {
    return `Semana del ${first.getDate()} al ${last.getDate()} de ${lastMonth}`;
  }
  return `Semana del ${first.getDate()} de ${firstMonth} al ${last.getDate()} de ${lastMonth}`;
}

const SHORT_MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "23 – 29 nov"; si la semana cruza de mes o de año, "29 dic – 4 ene". */
export function formatWeekRangeShort(start: string): string {
  const first = parseDateString(start);
  const last = parseDateString(addDays(start, 6));
  const lastText = `${last.getDate()} ${SHORT_MONTHS[last.getMonth()]}`;
  if (first.getMonth() === last.getMonth()) return `${first.getDate()} – ${lastText}`;
  return `${first.getDate()} ${SHORT_MONTHS[first.getMonth()]} – ${lastText}`;
}
