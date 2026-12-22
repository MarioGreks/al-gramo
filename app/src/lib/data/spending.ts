/** Lógica pura del historial de gasto. Una semana cuenta en el mes en que empieza (su lunes). */
import { round2 } from '@/lib/planner';

import { addDays, parseDateString, toDateString, weekStart } from './dates';

/** Día 1 del mes de `date`, movido `offset` meses. */
export function monthStart(date: string, offset = 0): string {
  const d = parseDateString(date);
  return toDateString(new Date(d.getFullYear(), d.getMonth() + offset, 1));
}

/** Lunes de las semanas que empiezan en ese mes. */
export function weeksOfMonth(month: string): string[] {
  const next = monthStart(month, 1);
  const weeks: string[] = [];
  let week = weekStart(parseDateString(addDays(month, 6)));
  for (; week < next; week = addDays(week, 7)) weeks.push(week);
  return weeks;
}

export type Spent = { weekStart: string; total: number };

export function totalSpent(receipts: Spent[], week?: string): number {
  return round2(receipts.filter((r) => !week || r.weekStart === week).reduce((sum, r) => sum + r.total, 0));
}
