import { supabase } from '@/lib/supabase';

import { fetchAll } from './fetchAll';
import { syncShoppingList } from './shoppingSync';

/** Datos de una receta que el catálogo del planificador no incluye. */
export type RecipeDetail = {
  description: string | null;
  steps: string[];
  prepMinutes: number | null;
  photoUrl: string | null;
  extraIngredients: string[];
};

let cache: Map<string, RecipeDetail> | null = null;

/** Descripción, pasos, minutos y foto de todas las recetas visibles (cacheado en memoria). */
export async function loadRecipeDetails(): Promise<Map<string, RecipeDetail>> {
  if (cache) return cache;
  const rows = await fetchAll((from, to) =>
    supabase
      .from('recipes')
      .select('id, description, steps, prep_minutes, photo_url, extra_ingredients')
      .order('id')
      .range(from, to),
  );
  cache = new Map(
    rows.map((r) => [
      r.id,
      {
        description: r.description ?? null,
        steps: r.steps ?? [],
        prepMinutes: r.prep_minutes ?? null,
        photoUrl: r.photo_url ?? null,
        extraIngredients: r.extra_ingredients ?? [],
      },
    ]),
  );
  return cache;
}

/** Olvida los detalles cacheados (tras crear, editar o borrar una receta propia). */
export function invalidateRecipeDetails(): void {
  cache = null;
}

/** Id del menú al que pertenece una comida, o null si no existe. */
export async function menuIdOfMeal(menuMealId: string): Promise<string | null> {
  const { data, error } = await supabase.from('menu_meals').select('menu_id').eq('id', menuMealId).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.menu_id ?? null;
}

/** Nombre e icono de una persona, para mostrarla en el menú. */
export type PersonBadge = { name: string; icon: string | null };

/** Personas activas del hogar (id → nombre e icono). */
export async function loadPersonBadges(householdId: string): Promise<Map<string, PersonBadge>> {
  const { data, error } = await supabase
    .from('people')
    .select('id, name, icon')
    .eq('household_id', householdId)
    .eq('is_active', true);
  if (error) throw new Error(error.message);
  return new Map((data ?? []).map((p) => [p.id, { name: p.name, icon: p.icon ?? null }]));
}

/** Añade un plato a un hueco vacío del menú, con sus comensales. Devuelve el id de la comida. */
export async function addMeal(
  menuId: string,
  date: string,
  slot: 'comida' | 'cena',
  recipeId: string,
  attendeeIds: string[],
  sideRecipeId: string | null = null,
): Promise<string> {
  const { data, error } = await supabase
    .from('menu_meals')
    .insert({ menu_id: menuId, date, slot, recipe_id: recipeId, side_recipe_id: sideRecipeId })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  const rows = [...new Set(attendeeIds)].map((personId) => ({ menu_meal_id: data.id, person_id: personId }));
  if (rows.length > 0) {
    const att = await supabase.from('meal_attendance').insert(rows);
    if (att.error) throw new Error(att.error.message);
  }
  void syncShoppingList(menuId);
  return data.id;
}
