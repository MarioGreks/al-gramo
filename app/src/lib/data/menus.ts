import { supabase } from '@/lib/supabase';
import type { MealSlot, MenuAssignment, PantryItem, Person, Recipe } from '@/lib/planner';
import { applyCooking } from '@/lib/planner';

import { addDays } from './dates';
import { loadCatalog } from './catalog';
import { adjustPantry } from './pantry';
import { supermarketIdBySlug } from './household';
import { syncShoppingList, syncShoppingListOfMeal } from './shoppingSync';

export type MenuMealInfo = {
  id: string;
  date: string;
  slot: MealSlot;
  recipeId: string;
  /** ISO de cuando se cocinó, o null. */
  cookedAt: string | null;
  attendeeIds: string[];
};

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

/**
 * Devuelve el id del menú de la semana, creándolo si no existe
 * (con el supermercado por defecto: Mercadona).
 */
export async function getOrCreateMenu(householdId: string, weekStart: string): Promise<string> {
  const existing = await supabase
    .from('menus')
    .select('id')
    .eq('household_id', householdId)
    .eq('week_start', weekStart)
    .maybeSingle();
  fail(existing.error);
  if (existing.data) return existing.data.id;

  const supermarketId = await supermarketIdBySlug('mercadona');
  const { data, error } = await supabase
    .from('menus')
    .upsert(
      { household_id: householdId, week_start: weekStart, supermarket_id: supermarketId },
      { onConflict: 'household_id,week_start' },
    )
    .select('id')
    .single();
  fail(error);
  return data!.id;
}

/** Comidas del menú con sus comensales, ordenadas por fecha y comida antes de cena. */
export async function loadMenu(menuId: string): Promise<MenuMealInfo[]> {
  const { data: meals, error } = await supabase
    .from('menu_meals')
    .select('id, date, slot, recipe_id, cooked_at')
    .eq('menu_id', menuId)
    .order('date')
    .order('slot');
  fail(error);
  const rows = meals ?? [];
  if (rows.length === 0) return [];

  const { data: attendance, error: attError } = await supabase
    .from('meal_attendance')
    .select('menu_meal_id, person_id')
    .in(
      'menu_meal_id',
      rows.map((m) => m.id),
    );
  fail(attError);
  const byMeal = new Map<string, string[]>();
  for (const a of attendance ?? []) {
    const list = byMeal.get(a.menu_meal_id);
    if (list) list.push(a.person_id);
    else byMeal.set(a.menu_meal_id, [a.person_id]);
  }
  return rows.map((m) => ({
    id: m.id,
    date: m.date,
    slot: m.slot,
    recipeId: m.recipe_id,
    cookedAt: m.cooked_at,
    attendeeIds: byMeal.get(m.id) ?? [],
  }));
}

/**
 * Sustituye las comidas NO cocinadas del menú por las asignaciones generadas.
 * Los huecos ya cocinados se conservan y no se vuelven a rellenar.
 * Las asignaciones sin receta (recipeId null) se ignoran. Devuelve el menú resultante.
 */
export async function saveGeneratedMenu(menuId: string, assignments: MenuAssignment[]): Promise<MenuMealInfo[]> {
  const { data: current, error } = await supabase
    .from('menu_meals')
    .select('id, date, slot, cooked_at')
    .eq('menu_id', menuId);
  fail(error);
  const cookedKeys = new Set<string>();
  const staleIds: string[] = [];
  for (const m of current ?? []) {
    if (m.cooked_at) cookedKeys.add(`${m.date}|${m.slot}`);
    else staleIds.push(m.id);
  }

  if (staleIds.length > 0) {
    const att = await supabase.from('meal_attendance').delete().in('menu_meal_id', staleIds);
    fail(att.error);
    const del = await supabase.from('menu_meals').delete().in('id', staleIds);
    fail(del.error);
  }

  // Un solo registro por hueco (el último gana) y sin tocar los ya cocinados.
  const bySlot = new Map<string, MenuAssignment & { recipeId: string }>();
  for (const a of assignments) {
    if (!a.recipeId || cookedKeys.has(`${a.date}|${a.slot}`)) continue;
    bySlot.set(`${a.date}|${a.slot}`, { ...a, recipeId: a.recipeId });
  }
  const toInsert = [...bySlot.values()];
  if (toInsert.length > 0) {
    const { data: inserted, error: insError } = await supabase
      .from('menu_meals')
      .insert(toInsert.map((a) => ({ menu_id: menuId, date: a.date, slot: a.slot, recipe_id: a.recipeId })))
      .select('id, date, slot');
    fail(insError);
    const idByKey = new Map((inserted ?? []).map((m) => [`${m.date}|${m.slot}`, m.id]));
    const attendanceRows = toInsert.flatMap((a) => {
      const mealId = idByKey.get(`${a.date}|${a.slot}`);
      return mealId ? [...new Set(a.attendeeIds)].map((personId) => ({ menu_meal_id: mealId, person_id: personId })) : [];
    });
    if (attendanceRows.length > 0) {
      const { error: attError } = await supabase.from('meal_attendance').insert(attendanceRows);
      fail(attError);
    }
  }
  void syncShoppingList(menuId);
  return loadMenu(menuId);
}

/** Sustituye los comensales de una comida. */
export async function setAttendance(menuMealId: string, personIds: string[]): Promise<void> {
  const del = await supabase.from('meal_attendance').delete().eq('menu_meal_id', menuMealId);
  fail(del.error);
  const rows = [...new Set(personIds)].map((personId) => ({ menu_meal_id: menuMealId, person_id: personId }));
  if (rows.length > 0) {
    const { error } = await supabase.from('meal_attendance').insert(rows);
    fail(error);
  }
  void syncShoppingListOfMeal(menuMealId);
}

/** Cambia la receta de una comida. */
export async function replaceMeal(menuMealId: string, recipeId: string): Promise<void> {
  const { error } = await supabase.from('menu_meals').update({ recipe_id: recipeId }).eq('id', menuMealId);
  fail(error);
  void syncShoppingListOfMeal(menuMealId);
}

/**
 * Marca la comida como cocinada (pone cooked_at) y descuenta los ingredientes de la despensa
 * (solo los que cambian) con un ajuste atómico en el servidor. Devuelve la despensa nueva.
 * Si otro móvil ya la había marcado, no descuenta nada y devuelve la despensa tal cual.
 */
export async function markCooked(
  householdId: string,
  menuMealId: string,
  recipe: Recipe,
  attendeeIds: string[],
  people: Person[],
  pantry: PantryItem[],
): Promise<PantryItem[]> {
  // Primero se marca, y solo si nadie la había marcado ya: así la despensa nunca se resta dos veces.
  const { data: marked, error } = await supabase
    .from('menu_meals')
    .update({ cooked_at: new Date().toISOString() })
    .eq('id', menuMealId)
    .is('cooked_at', null)
    .select('id');
  fail(error);
  if (!marked || marked.length === 0) return pantry;

  const { pantry: next, changes } = applyCooking(pantry, recipe, attendeeIds, people);
  if (changes.length > 0) {
    const { ingredients } = await loadCatalog();
    const unitById = new Map(ingredients.map((i) => [i.id, i.unit]));
    const deltas = changes.flatMap((c) => {
      const unit = unitById.get(c.ingredientId);
      return unit ? [{ ingredientId: c.ingredientId, delta: c.delta, unit }] : [];
    });
    try {
      await adjustPantry(householdId, deltas);
    } catch (e) {
      // Sin despensa descontada, la comida no debe quedar cocinada.
      await supabase.from('menu_meals').update({ cooked_at: null }).eq('id', menuMealId);
      throw e;
    }
  }
  return next;
}

/** Ids de recetas usadas en las `weeksBack` semanas anteriores a `beforeWeekStart`. */
export async function recentRecipeIds(
  householdId: string,
  beforeWeekStart: string,
  weeksBack = 2,
): Promise<string[]> {
  const from = addDays(beforeWeekStart, -7 * weeksBack);
  const { data: menus, error } = await supabase
    .from('menus')
    .select('id')
    .eq('household_id', householdId)
    .gte('week_start', from)
    .lt('week_start', beforeWeekStart);
  fail(error);
  if (!menus || menus.length === 0) return [];
  const { data: meals, error: mealError } = await supabase
    .from('menu_meals')
    .select('recipe_id')
    .in(
      'menu_id',
      menus.map((m) => m.id),
    );
  fail(mealError);
  return [...new Set((meals ?? []).map((m) => m.recipe_id))];
}
