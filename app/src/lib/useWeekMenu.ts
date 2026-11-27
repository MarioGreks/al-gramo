import { useCallback, useRef, useState } from 'react';

import {
  addMeal,
  getOrCreateMenu,
  loadMenu,
  loadPersonNames,
  loadRecipeDetails,
  saveGeneratedMenu,
  type MenuMealInfo,
  type RecipeDetail,
} from '@/lib/data';
import { bumpRegenCount, loadPlanContext, weekSlots, type PlanContext } from '@/lib/menuPlan';
import type { MealSlot, MealSlotPlan, MenuAssignment, Recipe } from '@/lib/planner';
import { generateWeekMenu, suggestAlternatives } from '@/lib/planner';

export type WeekData = {
  week: string;
  menuId: string;
  meals: MenuMealInfo[];
  ctx: PlanContext;
  names: Map<string, string>;
  details: Map<string, RecipeDetail>;
};

/** Carga y acciones del menú de una semana (generar, sugerir y añadir platos). */
export function useWeekMenu(householdId: string, week: string) {
  const [data, setData] = useState<WeekData | null>(null);
  const [errorWeek, setErrorWeek] = useState<string | null>(null);
  const seq = useRef(0);

  const current = data && data.week === week ? data : null;

  const load = useCallback(async () => {
    const id = ++seq.current;
    try {
      const menuId = await getOrCreateMenu(householdId, week);
      const [meals, ctx, names, details] = await Promise.all([
        loadMenu(menuId),
        loadPlanContext(householdId, week),
        loadPersonNames(householdId),
        loadRecipeDetails(),
      ]);
      if (id !== seq.current) return;
      setData({ week, menuId, meals, ctx, names, details });
      setErrorWeek(null);
    } catch (e) {
      console.warn('Error al cargar el menú', e);
      if (id === seq.current) setErrorWeek(week);
    }
  }, [householdId, week]);

  /** Genera de nuevo los 14 huecos (lo cocinado se conserva). */
  const generate = useCallback(async () => {
    if (!current) return;
    const count = await bumpRegenCount(householdId, week);
    const slots = weekSlots(week, current.ctx.people);
    const assignments = generateWeekMenu({
      ...current.ctx,
      slots,
      seed: `${householdId}:${week}:${count}`,
    });
    const meals = await saveGeneratedMenu(current.menuId, assignments);
    setData({ ...current, meals });
  }, [current, householdId, week]);

  /** Slots y asignaciones actuales (los huecos vacíos cuentan con todos los comensales). */
  const plan = useCallback(
    (d: WeekData): { slots: MealSlotPlan[]; assignments: MenuAssignment[] } => {
      const slots = weekSlots(week, d.ctx.people).map((s) => {
        const meal = d.meals.find((m) => m.date === s.date && m.slot === s.slot);
        return meal ? { ...s, attendeeIds: meal.attendeeIds } : s;
      });
      const assignments = slots.map((s) => ({
        ...s,
        recipeId: d.meals.find((m) => m.date === s.date && m.slot === s.slot)?.recipeId ?? null,
      }));
      return { slots, assignments };
    },
    [week],
  );

  /** Hasta 5 platos sugeridos para un hueco. */
  const suggest = useCallback(
    (date: string, slot: MealSlot): Recipe[] => {
      if (!current) return [];
      const { slots, assignments } = plan(current);
      const index = slots.findIndex((s) => s.date === date && s.slot === slot);
      return suggestAlternatives(
        index,
        { ...current.ctx, slots, assignments, seed: `${householdId}:${week}:${date}:${slot}` },
        5,
      );
    },
    [current, householdId, plan, week],
  );

  /** Pone un plato en un hueco vacío y recarga. */
  const fill = useCallback(
    async (date: string, slot: MealSlot, recipe: Recipe) => {
      if (!current) return;
      await addMeal(current.menuId, date, slot, recipe.id, current.ctx.people.map((p) => p.id));
      await load();
    },
    [current, load],
  );

  return { data: current, error: errorWeek === week, load, generate, suggest, fill };
}
