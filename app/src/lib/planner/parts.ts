import type { Ingredient, MenuAssignment, Person, Recipe } from './types';

export type MealPart = { recipe: Recipe; attendeeIds: string[] };

/**
 * Qué se cocina en un hueco y para quién: la principal para los comensales que no tienen
 * alternativa, la alternativa para `altAttendeeIds` y la guarnición para todos.
 */
export function mealParts(a: MenuAssignment, recipeById: Map<string, Recipe>): MealPart[] {
  const main = a.recipeId ? recipeById.get(a.recipeId) : undefined;
  if (!main) return [];
  const alt = a.altRecipeId ? recipeById.get(a.altRecipeId) : undefined;
  const altIds = alt ? (a.altAttendeeIds ?? []) : [];
  const parts: MealPart[] = [];
  const mainIds = a.attendeeIds.filter((id) => !altIds.includes(id));
  if (mainIds.length > 0) parts.push({ recipe: main, attendeeIds: mainIds });
  if (alt && altIds.length > 0) parts.push({ recipe: alt, attendeeIds: altIds });
  const side = a.sideRecipeId ? recipeById.get(a.sideRecipeId) : undefined;
  if (side) parts.push({ recipe: side, attendeeIds: a.attendeeIds });
  return parts;
}

/** Alérgenos de una receta: unión de los de todos sus ingredientes, también los opcionales. */
export function recipeAllergens(recipe: Recipe, ingById: Map<string, Ingredient>): Set<string> {
  const set = new Set<string>();
  for (const ri of recipe.ingredients) {
    for (const a of ingById.get(ri.ingredientId)?.allergens ?? []) set.add(a);
  }
  return set;
}

/**
 * Ids de los comensales cuya parte de la comida lleva un alérgeno suyo, o tiene ingredientes
 * escritos a mano (sin alérgenos conocidos) y son alérgicos a algo.
 */
export function mealConflicts(
  a: MenuAssignment,
  recipeById: Map<string, Recipe>,
  people: Person[],
  ingById: Map<string, Ingredient>,
): string[] {
  const out = new Set<string>();
  for (const { recipe, attendeeIds } of mealParts(a, recipeById)) {
    const allergens = recipeAllergens(recipe, ingById);
    for (const p of people) {
      if (!attendeeIds.includes(p.id) || p.allergens.length === 0) continue;
      if (recipe.hasExtras || p.allergens.some((x) => allergens.has(x))) out.add(p.id);
    }
  }
  return [...out];
}
