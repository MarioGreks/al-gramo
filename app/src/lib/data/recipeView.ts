import type { MealSlot } from '@/lib/planner';
import { supabase } from '@/lib/supabase';

import { onCatalogInvalidated } from './catalog';
import { fetchAll } from './fetchAll';
import { toRecipePhoto, type RecipePhoto } from './mappers';
import { syncShoppingList } from './shoppingSync';

/** Datos de una receta que el catálogo del planificador no incluye. */
export type RecipeDetail = {
  description: string | null;
  steps: string[];
  prepMinutes: number | null;
  photo: RecipePhoto | null;
  extraIngredients: string[];
};

let cache: Map<string, RecipeDetail> | null = null;
let version = 0;
onCatalogInvalidated(invalidateRecipeDetails);

/** Descripción, pasos, minutos y foto de todas las recetas visibles (cacheado en memoria). */
export async function loadRecipeDetails(): Promise<Map<string, RecipeDetail>> {
  if (cache) return cache;
  const startedAt = version;
  const rows = await fetchAll((from, to) =>
    supabase
      .from('recipes')
      // Todas las columnas: así no falla si la base aún no tiene las del crédito de la foto.
      .select('*')
      .order('id')
      .range(from, to),
  );
  const details = new Map(
    rows.map((r) => [
      r.id,
      {
        description: r.description ?? null,
        steps: r.steps ?? [],
        prepMinutes: r.prep_minutes ?? null,
        photo: toRecipePhoto(r),
        extraIngredients: r.extra_ingredients ?? [],
      },
    ]),
  );
  // Invalidado mientras descargaba: no se guarda.
  if (startedAt === version) cache = details;
  return details;
}

/** Olvida los detalles cacheados (tras crear, editar o borrar una receta propia). */
export function invalidateRecipeDetails(): void {
  cache = null;
  version += 1;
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
  slot: MealSlot,
  recipeId: string,
  attendeeIds: string[],
  sideRecipeId: string | null = null,
): Promise<string> {
  const { data, error } = await supabase.rpc('add_menu_meal', {
    p_menu: menuId,
    p_date: date,
    p_slot: slot,
    p_recipe: recipeId,
    p_side: sideRecipeId,
    p_attendees: attendeeIds,
  });
  if (error) throw new Error(error.message);
  void syncShoppingList(menuId);
  return data!;
}
