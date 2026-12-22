import { supabase } from '@/lib/supabase';
import type { Ingredient, Recipe } from '@/lib/planner';

import { fetchAll } from './fetchAll';
import { mapIngredient, mapRecipes } from './mappers';

export type Catalog = { ingredients: Ingredient[]; recipes: Recipe[] };

let cache: Catalog | null = null;
let pending: Promise<Catalog> | null = null;
const invalidateListeners: (() => void)[] = [];

async function fetchCatalog(): Promise<Catalog> {
  // RLS decide qué recetas ve el usuario: las base y las de su hogar.
  const [ingredientRows, recipeRows, recipeIngredientRows] = await Promise.all([
    fetchAll((from, to) => supabase.from('ingredients').select('*').order('id').range(from, to)),
    fetchAll((from, to) => supabase.from('recipes').select('*').order('id').range(from, to)),
    fetchAll((from, to) =>
      supabase
        .from('recipe_ingredients')
        .select('*')
        .order('recipe_id')
        .order('ingredient_id')
        .range(from, to),
    ),
  ]);
  return {
    ingredients: ingredientRows.map(mapIngredient),
    recipes: mapRecipes(recipeRows, recipeIngredientRows),
  };
}

/** Ingredientes y recetas (base + del hogar), cacheados en memoria hasta invalidateCatalog(). */
export function loadCatalog(): Promise<Catalog> {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    // Si se invalida mientras descarga, `pending` cambia y esta descarga vieja no se guarda.
    const request: Promise<Catalog> = fetchCatalog()
      .then((catalog) => {
        if (pending === request) cache = catalog;
        return catalog;
      })
      .finally(() => {
        if (pending === request) pending = null;
      });
    pending = request;
  }
  return pending;
}

/** Olvida la caché (p. ej. tras crear o editar una receta del hogar). */
export function invalidateCatalog(): void {
  cache = null;
  pending = null;
  invalidateListeners.forEach((listener) => listener());
}

/** Para las cachés que dependen del catálogo (así no hay que importarlas aquí: sería circular). */
export function onCatalogInvalidated(listener: () => void): void {
  invalidateListeners.push(listener);
}

type MealRecipes = { recipeId: string; sideRecipeId: string | null; altRecipeId: string | null };

/**
 * Catálogo para pintar o calcular esas comidas. Otro móvil pudo crear una receta (principal,
 * guarnición o alternativa): si falta alguna en la caché, se recarga una vez.
 */
export async function loadCatalogFor(meals: MealRecipes[]): Promise<Catalog> {
  const catalog = await loadCatalog();
  const known = new Set(catalog.recipes.map((r) => r.id));
  if (!meals.some((m) => [m.recipeId, m.sideRecipeId, m.altRecipeId].some((id) => id && !known.has(id)))) {
    return catalog;
  }
  invalidateCatalog();
  return loadCatalog();
}
