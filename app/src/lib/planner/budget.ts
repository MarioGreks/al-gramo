import { suggestAlternatives, type MenuContext } from './menu';
import { buildShoppingList, type BuildShoppingListInput } from './shopping';
import type { MealSlotPlan, MenuAssignment } from './types';

/** Máximo de sustituciones que hace fitBudget. */
export const MAX_BUDGET_STEPS = 20;
/** Alternativas que se prueban por hueco en cada paso (las mejor puntuadas, que ya favorecen lo barato). */
const ALTERNATIVES_PER_SLOT = 10;
const EPS = 0.005;

export type FitBudgetInput = Omit<BuildShoppingListInput, 'assignments'> &
  Partial<Pick<MenuContext, 'recentRecipeIds' | 'filters' | 'seed'>> & {
    assignments: MenuAssignment[];
    /** Euros máximos de la compra semanal. */
    budget: number;
  };

export type FitBudgetResult = {
  assignments: MenuAssignment[];
  /** Total de la lista de la compra con las asignaciones devueltas. */
  total: number;
  withinBudget: boolean;
};

/**
 * Ajusta el menú al presupuesto. Si la compra supera `budget`, repite (máx. MAX_BUDGET_STEPS veces):
 *   1. para cada hueco con plato, prueba sus mejores alternativas válidas (suggestAlternatives:
 *      mismos filtros de tiempo, sin repetir recetas del menú, sin alérgenos ni gustos);
 *   2. calcula el total de buildShoppingList con cada sustitución posible;
 *   3. aplica la que deja el total más bajo (empate: el hueco anterior y, en el mismo hueco, la alternativa mejor puntuada).
 * Se detiene al cumplir el presupuesto o cuando ninguna sustitución baja el total.
 * Es determinista: no usa azar propio y la semilla solo afecta al orden de las alternativas.
 */
export function fitBudget(input: FitBudgetInput): FitBudgetResult {
  const { budget, assignments: initial, ...rest } = input;
  const { recipes } = rest;
  const totalOf = (assignments: MenuAssignment[]) => buildShoppingList({ ...rest, assignments }).total;

  let assignments = initial;
  let total = totalOf(assignments);

  for (let step = 0; step < MAX_BUDGET_STEPS && total > budget + EPS; step++) {
    const slots: MealSlotPlan[] = assignments.map((a) => ({
      date: a.date,
      slot: a.slot,
      attendeeIds: a.attendeeIds,
    }));
    const context = {
      ...rest,
      recentRecipeIds: rest.recentRecipeIds ?? [],
      seed: rest.seed ?? 'presupuesto',
      slots,
      assignments,
    };

    let best: { index: number; recipeId: string; total: number } | null = null;
    for (let index = 0; index < assignments.length; index++) {
      if (!assignments[index].recipeId) continue;
      for (const alt of suggestAlternatives(index, context, ALTERNATIVES_PER_SLOT)) {
        const candidate = assignments.map((a, i) => (i === index ? { ...a, recipeId: alt.id } : a));
        const t = totalOf(candidate);
        if (best === null || t < best.total - 1e-9) {
          best = { index, recipeId: alt.id, total: t };
        }
      }
    }
    if (best === null || best.total >= total - 1e-9) break;

    const chosen = best;
    assignments = assignments.map((a, i) => {
      if (i !== chosen.index) return a;
      const newRecipe = recipes.find((r) => r.id === chosen.recipeId);
      const next: MenuAssignment = {
        ...a,
        recipeId: chosen.recipeId,
        altRecipeId: null,
        altAttendeeIds: [],
        sideRecipeId: newRecipe?.tags?.includes('pide_guarnicion') ? (a.sideRecipeId ?? null) : null,
      };
      delete next.reason; // el aviso del plato anterior ya no aplica
      return next;
    });
    total = chosen.total;
  }

  return { assignments, total, withinBudget: total <= budget + EPS };
}
