import { describe, expect, it } from 'vitest';

import { ing, person, recipe, week } from './fixtures';
import { RELAXED_TIME_REASON, generateWeekMenu, isWeekendDate, suggestAlternatives, type GenerateMenuInput } from './menu';
import type { Recipe } from './types';

const ingredients = [ing('arroz'), ing('tomate')];
const people = [person('p1')];

function timed(id: string, category: string, prepMinutes: number | null): Recipe {
  return { ...recipe(id, category, [['arroz', 80], ['tomate', 50]]), prepMinutes };
}

/** `count` recetas de cada tiempo, cada una en su propia categoría para no chocar con los límites. */
function recipesOf(times: (number | null)[], count: number): Recipe[] {
  return times.flatMap((t, ti) =>
    Array.from({ length: count }, (_, i) => timed(`r${t ?? 'n'}-${i + 1}`, `cat${ti}-${i}`, t)),
  );
}

function input(over: Partial<GenerateMenuInput> = {}): GenerateMenuInput {
  return {
    slots: week(['p1'], 7),
    recipes: recipesOf([15, 45], 12),
    ingredients,
    people,
    pantry: [],
    products: [],
    recentRecipeIds: [],
    seed: 3,
    ...over,
  };
}

const minutesOf = (recipes: Recipe[], id: string | null) => recipes.find((r) => r.id === id)?.prepMinutes ?? null;

describe('isWeekendDate', () => {
  it('sábado y domingo son fin de semana', () => {
    expect(isWeekendDate('2026-11-30')).toBe(false); // lunes
    expect(isWeekendDate('2026-12-04')).toBe(false); // viernes
    expect(isWeekendDate('2026-12-05')).toBe(true);
    expect(isWeekendDate('2026-12-06')).toBe(true);
  });
});

describe('generateWeekMenu: tiempo máximo', () => {
  it('descarta entre semana las recetas por encima del límite', () => {
    const i = input({ filters: { maxPrepWeekday: 20 } });
    const menu = generateWeekMenu(i);
    menu.forEach((a) => {
      if (!isWeekendDate(a.date)) expect(minutesOf(i.recipes, a.recipeId)).toBeLessThanOrEqual(20);
      expect(a.reason).toBeUndefined();
    });
  });

  it('el fin de semana tiene su propio límite', () => {
    const i = input({ filters: { maxPrepWeekday: null, maxPrepWeekend: 20 } });
    const menu = generateWeekMenu(i);
    const weekend = menu.filter((a) => isWeekendDate(a.date));
    expect(weekend).toHaveLength(4);
    weekend.forEach((a) => expect(minutesOf(i.recipes, a.recipeId)).toBeLessThanOrEqual(20));
  });

  it('una receta sin tiempo conocido nunca se descarta', () => {
    const i = input({ recipes: recipesOf([null], 14), filters: { maxPrepWeekday: 10, maxPrepWeekend: 10 } });
    const menu = generateWeekMenu(i);
    expect(menu.every((a) => a.recipeId !== null && a.reason === undefined)).toBe(true);
  });

  it('si un hueco no tiene recetas tan rápidas, relaja solo el tiempo y avisa', () => {
    const recipes = [timed('rapida', 'a', 15), timed('media', 'b', 30), timed('lenta', 'c', 60)];
    const i = input({ recipes, slots: week(['p1'], 1), filters: { maxPrepWeekday: 20 } });
    const menu = generateWeekMenu(i);
    const fast = menu.filter((a) => a.recipeId === 'rapida');
    const relaxed = menu.filter((a) => a.recipeId !== 'rapida');
    expect(fast).toHaveLength(1);
    expect(fast[0].reason).toBeUndefined();
    expect(relaxed).toHaveLength(1);
    expect(relaxed[0].recipeId).toBe('media'); // la más rápida de las válidas
    expect(relaxed[0].reason).toBe(RELAXED_TIME_REASON);
  });

  it('suggestAlternatives respeta el mismo filtro', () => {
    const i = input({ filters: { maxPrepWeekday: 20 }, slots: week(['p1'], 1) });
    const assignments = generateWeekMenu(i);
    const alts = suggestAlternatives(0, { ...i, assignments }, 5);
    expect(alts.length).toBeGreaterThan(0);
    alts.forEach((r) => expect(r.prepMinutes).toBeLessThanOrEqual(20));
  });
});
