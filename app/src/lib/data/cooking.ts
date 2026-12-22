import { applyCooking, mealParts } from '@/lib/planner';
import type { CatalogContext, MenuAssignment, PantryChange, PantryItem, Person, Recipe } from '@/lib/planner';

import type { MenuMealInfo } from './menus';

/** La comida del menú como asignación del planificador (con guarnición y alternativa). */
export function toAssignment(meal: MenuMealInfo): MenuAssignment {
  return {
    date: meal.date,
    slot: meal.slot,
    recipeId: meal.recipeId,
    attendeeIds: meal.attendeeIds,
    sideRecipeId: meal.sideRecipeId,
    altRecipeId: meal.altRecipeId,
    altAttendeeIds: meal.altAttendeeIds,
  };
}

/**
 * Lo que sale de la despensa al cocinar la comida: cada parte (principal, alternativa, guarnición)
 * descuenta de lo que dejó la anterior, y los cambios se suman por ingrediente.
 */
export function cookingChanges(
  meal: MenuMealInfo,
  recipes: Recipe[],
  people: Person[],
  pantry: PantryItem[],
  catalog?: CatalogContext,
): { pantry: PantryItem[]; changes: PantryChange[] } {
  const recipeById = new Map(recipes.map((r) => [r.id, r]));
  const total = new Map<string, number>();
  let next = pantry;
  // Si se quitó un comensal, ya no come la alternativa.
  const assignment = { ...toAssignment(meal), altAttendeeIds: meal.altAttendeeIds.filter((id) => meal.attendeeIds.includes(id)) };
  for (const part of mealParts(assignment, recipeById)) {
    const res = applyCooking(next, part.recipe, part.attendeeIds, people, catalog);
    next = res.pantry;
    for (const c of res.changes) total.set(c.ingredientId, (total.get(c.ingredientId) ?? 0) + c.delta);
  }
  const changes = [...total].map(([ingredientId, delta]) => ({ ingredientId, delta: Math.round(delta * 100) / 100 }));
  return { pantry: next, changes };
}

/** La despensa que quedará después de cocinar esas comidas (no baja de 0). */
export function pantryAfterMeals(
  meals: MenuMealInfo[],
  recipes: Recipe[],
  people: Person[],
  pantry: PantryItem[],
  catalog?: CatalogContext,
): PantryItem[] {
  return meals.reduce((left, meal) => cookingChanges(meal, recipes, people, left, catalog).pantry, pantry);
}
