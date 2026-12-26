import { useCallback, useRef, useState } from 'react';

import {
  addMeal,
  getOrCreateMenu,
  loadMenu,
  loadPersonBadges,
  loadRecipeDetails,
  saveGeneratedMenu,
  toAssignment,
  type MenuMealInfo,
  type PersonBadge,
  type RecipeDetail,
} from '@/lib/data';
import { bumpRegenCount, loadPlanContext, weekSlots, type PlanContext } from '@/lib/menuPlan';
import type { MenuPrefs } from '@/lib/menuPrefs';
import {
  buildShoppingList,
  fitBudget,
  generateWeekMenu,
  sideFor,
  suggestAlternatives,
  withoutCooked,
  type MealSlot,
  type MealSlotPlan,
  type MenuAssignment,
  type MenuFilters,
  type Recipe,
} from '@/lib/planner';

export type WeekData = {
  week: string;
  menuId: string;
  meals: MenuMealInfo[];
  ctx: PlanContext;
  people: Map<string, PersonBadge>;
  details: Map<string, RecipeDetail>;
};

/** Resultado de generar: importe estimado de la compra y si cumple el presupuesto. */
export type GenerateOutcome = {
  /** Total estimado de la lista de la compra (0 si no hay precios). */
  total: number;
  /** Presupuesto aplicado, o null si no había. */
  budget: number | null;
  withinBudget: boolean;
};

/** Lo que el planificador usa de unas preferencias (el presupuesto va aparte). */
export function menuFilters(prefs: MenuPrefs): MenuFilters {
  return { maxPrepWeekday: prefs.maxPrepWeekday, maxPrepWeekend: prefs.maxPrepWeekend, pantryFirst: prefs.pantryFirst };
}

/**
 * Carga y acciones del menú de una semana (generar, sugerir y añadir platos).
 * `filters` son los filtros efectivos, que usan las sugerencias de plato.
 */
export function useWeekMenu(householdId: string, week: string, filters?: MenuFilters) {
  const [data, setData] = useState<WeekData | null>(null);
  const [errorWeek, setErrorWeek] = useState<string | null>(null);
  const [notices, setNotices] = useState<{ week: string; byMeal: Map<string, string> } | null>(null);
  const seq = useRef(0);

  const current = data && data.week === week ? data : null;

  const load = useCallback(async () => {
    const id = ++seq.current;
    try {
      const menuId = await getOrCreateMenu(householdId, week);
      const meals = await loadMenu(menuId);
      const [ctx, people] = await Promise.all([
        loadPlanContext(householdId, week, meals),
        loadPersonBadges(householdId),
        loadRecipeDetails(),
      ]);
      // Si el catálogo se ha recargado, los detalles también; si no, sale de la caché.
      const details = await loadRecipeDetails();
      if (id !== seq.current) return;
      setData({ week, menuId, meals, ctx, people, details });
      setErrorWeek(null);
    } catch (e) {
      console.warn('Error al cargar el menú', e);
      if (id === seq.current) setErrorWeek(week);
    }
  }, [householdId, week]);

  /**
   * Genera de nuevo comidas y cenas (lo cocinado y los desayunos se conservan) con los filtros dados.
   * Con presupuesto, sustituye platos hasta cumplirlo o hasta no poder bajar más.
   */
  const generate = useCallback(
    async (prefs: MenuPrefs): Promise<GenerateOutcome | null> => {
      if (!current) return null;
      const count = await bumpRegenCount(householdId, week);
      const { slots, recipes, kept } = withoutCooked(weekSlots(week, current.ctx.people), current.ctx.recipes, current.meals);
      const fixed = kept.map(toAssignment);
      const seed = `${householdId}:${week}:${count}`;
      const ctx = { ...current.ctx, recipes, filters: menuFilters(prefs) };
      let assignments = generateWeekMenu({ ...ctx, slots, seed });
      let total = buildShoppingList({ ...ctx, assignments: [...assignments, ...fixed] }).total;
      let withinBudget = true;
      if (prefs.weeklyBudget !== null) {
        const fit = fitBudget({ ...ctx, seed, assignments, fixed, budget: prefs.weeklyBudget });
        assignments = fit.assignments;
        total = fit.total;
        withinBudget = fit.withinBudget;
      }
      const meals = await saveGeneratedMenu(current.menuId, [...assignments, ...fixed]);
      const byMeal = new Map(assignments.flatMap((a) => (a.reason ? [[`${a.date}|${a.slot}`, a.reason] as const] : [])));
      setNotices({ week, byMeal });
      setData({ ...current, meals });
      return { total, budget: prefs.weeklyBudget, withinBudget };
    },
    [current, householdId, week],
  );

  /** Slots y asignaciones actuales (los huecos vacíos cuentan con todos los comensales). */
  const plan = useCallback(
    (d: WeekData): { slots: MealSlotPlan[]; assignments: MenuAssignment[] } => {
      const slots = weekSlots(week, d.ctx.people).map((s) => {
        const meal = d.meals.find((m) => m.date === s.date && m.slot === s.slot);
        return meal ? { ...s, attendeeIds: meal.attendeeIds } : s;
      });
      const assignments = slots.map((s) => {
        const meal = d.meals.find((m) => m.date === s.date && m.slot === s.slot);
        return meal ? toAssignment(meal) : { ...s, recipeId: null };
      });
      return { slots, assignments };
    },
    [week],
  );

  /** Todos los platos válidos para un hueco, mejor puntuados primero. */
  const suggest = useCallback(
    (date: string, slot: MealSlot): Recipe[] => {
      if (!current) return [];
      const { slots, assignments } = plan(current);
      const index = slots.findIndex((s) => s.date === date && s.slot === slot);
      return suggestAlternatives(
        index,
        { ...current.ctx, filters, slots, assignments, seed: `${householdId}:${week}:${date}:${slot}` },
        Infinity,
        true,
      );
    },
    [current, filters, householdId, plan, week],
  );

  /** Pone un plato en un hueco vacío y recarga. */
  const fill = useCallback(
    async (date: string, slot: MealSlot, recipe: Recipe) => {
      if (!current) return;
      // La guarnición se calcula con el plato ya puesto en su hueco.
      const { slots, assignments } = plan(current);
      const index = slots.findIndex((s) => s.date === date && s.slot === slot);
      const withDish = assignments.map((a, i) => (i === index ? { ...a, recipeId: recipe.id } : a));
      const side = sideFor(recipe, index, {
        ...current.ctx,
        filters,
        slots,
        assignments: withDish,
        seed: `${householdId}:${week}:${date}:${slot}`,
      });
      await addMeal(current.menuId, date, slot, recipe.id, current.ctx.people.map((p) => p.id), side);
      await load();
    },
    [current, filters, householdId, load, plan, week],
  );

  /** Avisos de la última generación (p. ej. tiempo relajado), por 'fecha|comida'. */
  const mealNotices = notices && notices.week === week ? notices.byMeal : null;

  return { data: current, error: errorWeek === week, mealNotices, load, generate, suggest, fill };
}
