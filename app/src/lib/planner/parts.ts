import type { MenuAssignment, Recipe } from './types';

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
