/** Lógica pura de los widgets: qué se enseña con los últimos datos guardados. Se prueba con vitest. */
import { aisleRank, formatAmount, normalizeAisle } from '@/lib/data/shoppingRows';
import { formatDayShort, toDateString, weekStart } from '@/lib/data/dates';
import type { AmountUnit, MealSlot } from '@/lib/planner';

export type WidgetMeal = {
  id: string;
  date: string;
  slot: MealSlot;
  title: string;
  category: string | null;
  minutes: number | null;
};

export type WidgetItem = {
  name: string;
  /** "500 g", "2 × 1 kg" o vacío en las cosas sueltas. */
  amount: string;
  aisle: string | null;
  checked: boolean;
};

/** Últimos datos descargados: se enseñan también sin conexión. */
export type WidgetData = {
  /** Momento de la descarga, en milisegundos. */
  savedAt: number;
  /** Lunes de la semana descargada. */
  week: string;
  meals: WidgetMeal[];
  items: WidgetItem[];
};

const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

/** "Sábado 26". */
export function dayTitle(now: Date): string {
  return `${WEEKDAYS[now.getDay()]} ${now.getDate()}`;
}

/** Hora del último dato: "18:40", o el día si no es de hoy ("25 dic"). */
export function savedLabel(savedAt: number, now: Date): string {
  const saved = new Date(savedAt);
  const day = toDateString(saved);
  if (day !== toDateString(now)) return formatDayShort(day);
  return `${saved.getHours()}:${String(saved.getMinutes()).padStart(2, '0')}`;
}

/** Los datos guardados sirven para hoy: son de esta semana. */
export function isThisWeek(data: WidgetData, now: Date): boolean {
  return data.week === weekStart(now);
}

/** Comida y cena de hoy, en ese orden. */
export function todayMeals(data: WidgetData, now: Date): WidgetMeal[] {
  const today = toDateString(now);
  return (['comida', 'cena'] as const).flatMap(
    (slot) => data.meals.find((m) => m.slot === slot && m.date === today) ?? [],
  );
}

/** Lo que falta por comprar, en el orden de la Lista. */
export function pendingItems(data: WidgetData): WidgetItem[] {
  return data.items
    .filter((i) => !i.checked)
    .sort(
      (a, b) => aisleRank(normalizeAisle(a.aisle)) - aisleRank(normalizeAisle(b.aisle)) || a.name.localeCompare(b.name, 'es'),
    );
}

/** "500 g" o "2 × 1 kg". */
export function itemAmount(packages: number, amount: number | null, unit: AmountUnit | null): string {
  const size = amount && unit ? formatAmount(amount, unit) : '';
  if (packages <= 1) return size;
  return size ? `${packages} × ${size}` : `${packages} paquetes`;
}

/** Filas de la lista que caben en un widget de `height` dp con la letra a `scale`. */
export function rowsThatFit(height: number, scale: number): number {
  const fixed = 24 + 18 * scale + 8 + 16 * scale + 8; // márgenes, título y «y N más»
  return Math.max(1, Math.floor((height - fixed) / (22 * scale + 22)));
}
