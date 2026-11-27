import { supabase } from '@/lib/supabase';
import type { Ingredient, Recipe } from '@/lib/planner';

import { fetchAll } from './fetchAll';
import { mapIngredient, mapRecipes } from './mappers';

export type Catalog = { ingredients: Ingredient[]; recipes: Recipe[] };

let cache: Catalog | null = null;
let pending: Promise<Catalog> | null = null;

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
    pending = fetchCatalog()
      .then((catalog) => {
        cache = catalog;
        return catalog;
      })
      .finally(() => {
        pending = null;
      });
  }
  return pending;
}

/** Olvida la caché (p. ej. tras crear o editar una receta del hogar). */
export function invalidateCatalog(): void {
  cache = null;
  pending = null;
}
