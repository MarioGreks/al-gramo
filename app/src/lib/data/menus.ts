import { supabase } from '@/lib/supabase';
import type { MealSlot, MenuAssignment, PantryItem, Person, Recipe } from '@/lib/planner';

import { addDays } from './dates';
import { loadCatalog } from './catalog';
import { adjustPantry } from './pantry';
import { cookingChanges, toAssignment } from './cooking';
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
  /** Guarnición de la comida, o null. */
  sideRecipeId: string | null;
  /** Receta alternativa de la comida, o null. */
  altRecipeId: string | null;
  /** Quienes comen la alternativa (subconjunto de attendeeIds). */
  altAttendeeIds: string[];
};

export { toAssignment };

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

/** Id del menú de la semana si ya existe (no lo crea), o null. */
export async function findMenuId(householdId: string, weekStart: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('menus')
    .select('id')
    .eq('household_id', householdId)
    .eq('week_start', weekStart)
    .maybeSingle();
  fail(error);
  return data?.id ?? null;
}

/** Comidas del menú con sus comensales, ordenadas por fecha y comida antes de cena. */
export async function loadMenu(menuId: string): Promise<MenuMealInfo[]> {
  const { data: meals, error } = await supabase
    .from('menu_meals')
    .select('id, date, slot, recipe_id, cooked_at, side_recipe_id, alt_recipe_id')
    .eq('menu_id', menuId)
    .order('date')
    .order('slot');
  fail(error);
  const rows = meals ?? [];
  if (rows.length === 0) return [];

  const { data: attendance, error: attError } = await supabase
    .from('meal_attendance')
    .select('menu_meal_id, person_id, eats_alt')
    .in(
      'menu_meal_id',
      rows.map((m) => m.id),
    );
  fail(attError);
  const byMeal = new Map<string, { all: string[]; alt: string[] }>();
  for (const a of attendance ?? []) {
    let entry = byMeal.get(a.menu_meal_id);
    if (!entry) byMeal.set(a.menu_meal_id, (entry = { all: [], alt: [] }));
    entry.all.push(a.person_id);
    if (a.eats_alt) entry.alt.push(a.person_id);
  }
  return rows.map((m) => ({
    id: m.id,
    date: m.date,
    slot: m.slot,
    recipeId: m.recipe_id,
    cookedAt: m.cooked_at,
    attendeeIds: byMeal.get(m.id)?.all ?? [],
    sideRecipeId: m.side_recipe_id,
    altRecipeId: m.alt_recipe_id,
    altAttendeeIds: byMeal.get(m.id)?.alt ?? [],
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
      .insert(
        toInsert.map((a) => ({
          menu_id: menuId,
          date: a.date,
          slot: a.slot,
          recipe_id: a.recipeId,
          side_recipe_id: a.sideRecipeId ?? null,
          alt_recipe_id: a.altRecipeId ?? null,
        })),
      )
      .select('id, date, slot');
    fail(insError);
    const idByKey = new Map((inserted ?? []).map((m) => [`${m.date}|${m.slot}`, m.id]));
    const attendanceRows = toInsert.flatMap((a) => {
      const mealId = idByKey.get(`${a.date}|${a.slot}`);
      return mealId
        ? [...new Set(a.attendeeIds)].map((personId) => ({
            menu_meal_id: mealId,
            person_id: personId,
            eats_alt: !!a.altRecipeId && (a.altAttendeeIds ?? []).includes(personId),
          }))
        : [];
    });
    if (attendanceRows.length > 0) {
      const { error: attError } = await supabase.from('meal_attendance').insert(attendanceRows);
      fail(attError);
    }
  }
  void syncShoppingList(menuId);
  return loadMenu(menuId);
}

/**
 * Sustituye los comensales de una comida. Quien sigue conserva su `eats_alt`;
 * si ya nadie come la alternativa, se quita.
 */
export async function setAttendance(menuMealId: string, personIds: string[]): Promise<void> {
  const prev = await supabase.from('meal_attendance').select('person_id, eats_alt').eq('menu_meal_id', menuMealId);
  fail(prev.error);
  const altBefore = new Set((prev.data ?? []).filter((a) => a.eats_alt).map((a) => a.person_id));
  const del = await supabase.from('meal_attendance').delete().eq('menu_meal_id', menuMealId);
  fail(del.error);
  const rows = [...new Set(personIds)].map((personId) => ({
    menu_meal_id: menuMealId,
    person_id: personId,
    eats_alt: altBefore.has(personId),
  }));
  if (rows.length > 0) {
    const { error } = await supabase.from('meal_attendance').insert(rows);
    fail(error);
  }
  if (!rows.some((r) => r.eats_alt)) {
    const { error } = await supabase.from('menu_meals').update({ alt_recipe_id: null }).eq('id', menuMealId);
    fail(error);
  }
  void syncShoppingListOfMeal(menuMealId);
}

/** Cambia la receta principal: quita la alternativa y guarda la guarnición indicada. */
export async function replaceMeal(menuMealId: string, recipe: Recipe, sideRecipeId: string | null): Promise<void> {
  const { error } = await supabase
    .from('menu_meals')
    .update({ recipe_id: recipe.id, alt_recipe_id: null, side_recipe_id: sideRecipeId })
    .eq('id', menuMealId);
  fail(error);
  const att = await supabase.from('meal_attendance').update({ eats_alt: false }).eq('menu_meal_id', menuMealId);
  fail(att.error);
  void syncShoppingListOfMeal(menuMealId);
}

/** Pone o quita la guarnición de una comida. */
export async function setMealSide(menuMealId: string, sideRecipeId: string | null): Promise<void> {
  const { error } = await supabase.from('menu_meals').update({ side_recipe_id: sideRecipeId }).eq('id', menuMealId);
  fail(error);
  void syncShoppingListOfMeal(menuMealId);
}

/**
 * Pone o quita la receta alternativa y quién la come. Sin receta o sin comensales
 * de la alternativa, queda sin alternativa.
 */
export async function setMealAlt(
  menuMealId: string,
  altRecipeId: string | null,
  altAttendeeIds: string[],
): Promise<void> {
  const eating = altRecipeId ? altAttendeeIds : [];
  const { error } = await supabase
    .from('menu_meals')
    .update({ alt_recipe_id: eating.length > 0 ? altRecipeId : null })
    .eq('id', menuMealId);
  fail(error);
  const reset = await supabase.from('meal_attendance').update({ eats_alt: false }).eq('menu_meal_id', menuMealId);
  fail(reset.error);
  if (eating.length > 0) {
    const set = await supabase
      .from('meal_attendance')
      .update({ eats_alt: true })
      .eq('menu_meal_id', menuMealId)
      .in('person_id', eating);
    fail(set.error);
  }
  void syncShoppingListOfMeal(menuMealId);
}

/**
 * Marca la comida como cocinada (pone cooked_at) y descuenta los ingredientes de la despensa
 * (principal, alternativa y guarnición; solo los que cambian) con un ajuste atómico en el servidor.
 * `meal` lleva ya los comensales editados. Devuelve la despensa nueva.
 * Si otro móvil ya la había marcado, no descuenta nada y devuelve la despensa tal cual.
 */
export async function markCooked(
  householdId: string,
  meal: MenuMealInfo,
  recipes: Recipe[],
  people: Person[],
  pantry: PantryItem[],
): Promise<PantryItem[]> {
  // Primero se marca, y solo si nadie la había marcado ya: así la despensa nunca se resta dos veces.
  const { data: marked, error } = await supabase
    .from('menu_meals')
    .update({ cooked_at: new Date().toISOString() })
    .eq('id', meal.id)
    .is('cooked_at', null)
    .select('id');
  fail(error);
  if (!marked || marked.length === 0) return pantry;

  const { pantry: next, changes } = cookingChanges(meal, recipes, people, pantry);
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
      await supabase.from('menu_meals').update({ cooked_at: null }).eq('id', meal.id);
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
