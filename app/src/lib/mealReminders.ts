import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

import { addDays, findMenuId, loadCatalogFor, loadMenu, loadPersonBadges, weekStart, type MenuMealInfo } from '@/lib/data';
import { CHANNEL_ID, ensurePermission } from '@/lib/reminder';

/**
 * Avisos locales de comidas: qué toca (9:00, 12:00 y 20:00). Se reprograman enteros cada vez que cambia el menú.
 * Sin «¿habéis cocinado?»: un aviso local no sabe si otro móvil ya lo marcó (haría falta push).
 * Los `comida-*` antiguos (incluidos los `comida-hecho-*` de la primera versión) se cancelan al reprogramar.
 * Todo falla en silencio, como reminder.ts.
 */

const KEY = 'reminder.meals';
const PREFIX = 'comida-';
const DAYS_AHEAD = 7;

/** Hora local y texto de cada aviso por comida. */
const WHAT: Record<string, { at: [number, number]; verb: string }> = {
  desayuno: { at: [9, 0], verb: 'desayunamos' },
  comida: { at: [12, 0], verb: 'comemos' },
  cena: { at: [20, 0], verb: 'cenamos' },
};

export type MealReminder = { identifier: string; date: Date; title: string; body: string; route: string };

function atTime(day: string, [h, m]: [number, number]): Date {
  const [y, mo, d] = day.split('-').map(Number);
  return new Date(y, mo - 1, d, h, m, 0, 0);
}

function joinNames(names: string[]): string {
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}` : (names[0] ?? '');
}

/** Lógica pura: qué avisos toca programar (solo futuros y dentro de los próximos 7 días). */
export function buildMealReminders(
  meals: MenuMealInfo[],
  titles: Map<string, string>,
  names: Map<string, string>,
  now: Date,
): MealReminder[] {
  const limit = now.getTime() + DAYS_AHEAD * 24 * 60 * 60 * 1000;
  const out: MealReminder[] = [];
  const add = (r: MealReminder) => {
    const t = r.date.getTime();
    if (t > now.getTime() && t <= limit) out.push(r);
  };
  for (const m of meals) {
    const title = titles.get(m.recipeId);
    const what = WHAT[m.slot];
    if (!title || !what) continue;
    const route = `/receta/${m.id}`;
    const parts: string[] = [];
    const side = m.sideRecipeId ? titles.get(m.sideRecipeId) : null;
    if (side) parts.push(`Con ${side}.`);
    const alt = m.altRecipeId ? titles.get(m.altRecipeId) : null;
    if (alt) {
      const who = joinNames(m.altAttendeeIds.map((id) => names.get(id)).filter((n): n is string => !!n));
      parts.push(who ? `Para ${who}: ${alt}.` : `Alternativa: ${alt}.`);
    }
    add({
      identifier: `${PREFIX}que-${m.id}`,
      date: atTime(m.date, what.at),
      title: `Hoy ${what.verb}: ${title}`,
      body: parts.length > 0 ? parts.join(' ') : '¡Que aproveche!',
      route,
    });
  }
  return out;
}

async function stored(): Promise<'on' | 'off' | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw === 'on' || raw === 'off' ? raw : null;
  } catch {
    return null;
  }
}

async function hasPermission(): Promise<boolean> {
  try {
    return (await Notifications.getPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Activado salvo que se haya apagado, y solo si hay permiso de notificaciones. */
export async function areMealRemindersEnabled(): Promise<boolean> {
  return (await stored()) !== 'off' && (await hasPermission());
}

/** Cancela todos los avisos de comidas (p. ej. al salir del hogar). */
export async function cancelMealReminders(): Promise<void> {
  try {
    await cancelAll();
  } catch {
    // Sin notificaciones: nada que cancelar.
  }
}

async function cancelAll(): Promise<void> {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    all.filter((n) => n.identifier.startsWith(PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}

async function run(householdId: string): Promise<void> {
  try {
    if (!(await areMealRemindersEnabled())) {
      await cancelAll();
      return;
    }
    const start = weekStart();
    const ids = await Promise.all([start, addDays(start, 7)].map((w) => findMenuId(householdId, w)));
    const [badges, ...menus] = await Promise.all([
      loadPersonBadges(householdId),
      ...ids.filter((id): id is string => id !== null).map((id) => loadMenu(id)),
    ]);
    const meals = menus.flat() as MenuMealInfo[];
    const catalog = await loadCatalogFor(meals);
    const titles = new Map(catalog.recipes.map((r) => [r.id, r.title]));
    const names = new Map([...badges].map(([id, b]) => [id, b.name]));
    const reminders = buildMealReminders(meals, titles, names, new Date());
    await cancelAll();
    for (const r of reminders) {
      await Notifications.scheduleNotificationAsync({
        identifier: r.identifier,
        content: { title: r.title, body: r.body, data: { route: r.route } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.date, channelId: CHANNEL_ID },
      });
    }
  } catch {
    // Sin notificaciones o sin conexión: se ignora.
  }
}

let current: Promise<void> = Promise.resolve();

/** Reprograma los avisos de comidas; las llamadas se encadenan para no solaparse. */
export function syncMealReminders(householdId: string): Promise<void> {
  current = current.then(() => run(householdId));
  return current;
}

/** Activa o desactiva los avisos. Al activar pide permiso; si se niega queda apagado y devuelve false. */
export async function setMealRemindersEnabled(on: boolean): Promise<boolean> {
  try {
    if (on && !(await ensurePermission())) on = false;
    await AsyncStorage.setItem(KEY, on ? 'on' : 'off');
    if (!on) await cancelAll();
    return on;
  } catch {
    return false;
  }
}
