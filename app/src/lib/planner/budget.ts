import { sideFor, suggestAlternatives, type MenuContext } from './menu';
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
    /** Comidas que cuentan en el gasto pero no se cambian (desayunos puestos a mano). */
    fixed?: MenuAssignment[];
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
  const { budget, assignments: initial, fixed = [], ...rest } = input;
  const totalOf = (assignments: MenuAssignment[]) => buildShoppingList({ ...rest, assignments: [...assignments, ...fixed] }).total;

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

    let best: { assignments: MenuAssignment[]; total: number } | null = null;
    for (let index = 0; index < assignments.length; index++) {
      const current = assignments[index];
      if (!current.recipeId) continue;
      // La guarnición no depende del plato: se calcula una vez por hueco.
      let side: string | null | undefined;
      for (const alt of suggestAlternatives(index, context, ALTERNATIVES_PER_SLOT)) {
        const next: MenuAssignment = {
          ...current,
          recipeId: alt.id,
          altRecipeId: null,
          altAttendeeIds: [],
          sideRecipeId: null,
        };
        delete next.reason; // el aviso del plato anterior ya no aplica
        const candidate = assignments.map((a, i) => (i === index ? next : a));
        if (alt.tags?.includes('pide_guarnicion')) {
          if (side === undefined) {
            side = current.sideRecipeId ?? sideFor(alt, index, { ...context, assignments: candidate });
          }
          next.sideRecipeId = side;
        }
        const t = totalOf(candidate);
        if (best === null || t < best.total - 1e-9) {
          best = { assignments: candidate, total: t };
        }
      }
    }
    if (best === null || best.total >= total - 1e-9) break;
    assignments = best.assignments;
    total = best.total;
  }

  return { assignments, total, withinBudget: total <= budget + EPS };
}
