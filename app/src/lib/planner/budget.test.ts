import { describe, expect, it } from 'vitest';

import { fitBudget, type FitBudgetInput } from './budget';
import { generateWeekMenu } from './menu';
import { buildShoppingList } from './shopping';
import { ing, person, prod, recipe, week } from './fixtures';
import type { MenuAssignment } from './types';

// Cada plato gasta justo un paquete (2 comensales x 500 g = 1000 g), así cada cambio mueve el total.
const ingredients = [ing('patata'), ing('solomillo'), ing('alergeno', { allergens: ['gluten'] })];
const products = [prod('patata', 1000, 'g', 1), prod('solomillo', 1000, 'g', 20), prod('alergeno', 1000, 'g', 0.5)];
const people = [person('p1'), person('p2')];

const cheap = Array.from({ length: 6 }, (_, i) => recipe(`barata-${i + 1}`, `cb${i}`, [['patata', 500]]));
const dear = Array.from({ length: 6 }, (_, i) => recipe(`cara-${i + 1}`, `cc${i}`, [['solomillo', 500]]));
const dearIds = dear.map((r) => r.id);

function assigned(ids: string[]): MenuAssignment[] {
  return week(['p1', 'p2'], 3).map((s, i) => ({ ...s, recipeId: ids[i] }));
}

function base(budget: number, over: Partial<FitBudgetInput> = {}): FitBudgetInput {
  return {
    assignments: assigned(dearIds),
    budget,
    recipes: [...dear, ...cheap],
    ingredients,
    people,
    pantry: [],
    products,
    ...over,
  };
}

describe('fitBudget', () => {
  it('con presupuesto holgado no cambia nada', () => {
    const r = fitBudget(base(500));
    expect(r.withinBudget).toBe(true);
    expect(r.total).toBe(120);
    expect(r.assignments).toEqual(assigned(dearIds));
  });

  it('con presupuesto ajustado sustituye platos y baja el total hasta cumplir', () => {
    const r = fitBudget(base(50));
    expect(r.withinBudget).toBe(true);
    expect(r.total).toBeLessThanOrEqual(50);
    expect(r.total).toBeLessThan(120);
    expect(r.assignments.filter((a) => a.recipeId?.startsWith('barata'))).toHaveLength(4);
    const used = r.assignments.map((a) => a.recipeId);
    expect(new Set(used).size).toBe(used.length); // sin repetir
  });

  it('lo fijo (desayunos) cuenta en el total pero no se cambia', () => {
    const fixed: MenuAssignment[] = [
      { date: '2026-12-05', slot: 'desayuno', recipeId: 'desayuno-caro', attendeeIds: ['p1', 'p2'] },
    ];
    const breakfast = recipe('desayuno-caro', 'desayuno', [['solomillo', 500]], ['desayuno']);
    const r = fitBudget(base(26, { fixed, recipes: [...dear, ...cheap, breakfast] }));
    expect(r.total).toBe(26); // 6 platos baratos + el desayuno
    expect(r.withinBudget).toBe(true);
    expect(r.assignments).toHaveLength(6);
  });

  it('si es imposible devuelve el mejor menú posible con withinBudget=false', () => {
    const r = fitBudget(base(1));
    expect(r.withinBudget).toBe(false);
    expect(r.total).toBe(6);
    expect(r.assignments.every((a) => a.recipeId?.startsWith('barata'))).toBe(true);
  });

  it('no sustituye por recetas con alérgenos de los comensales', () => {
    const trap = [recipe('trampa-1', 't1', [['alergeno', 500]]), recipe('trampa-2', 't2', [['alergeno', 500]])];
    const ppl = [person('p1', { allergens: ['gluten'] }), person('p2')];
    const r = fitBudget(base(1, { recipes: [...dear, ...trap], people: ppl }));
    expect(r.assignments.some((a) => a.recipeId?.startsWith('trampa'))).toBe(false);
    expect(r.withinBudget).toBe(false);
  });

  it('respeta el filtro de tiempo al sustituir', () => {
    const slow = cheap.map((r) => ({ ...r, prepMinutes: 90 }));
    const quick = cheap.slice(0, 2).map((r) => ({ ...r, id: `rapida-${r.id}`, prepMinutes: 10 }));
    const r = fitBudget(
      base(1, { recipes: [...dear, ...slow, ...quick], filters: { maxPrepWeekday: 30, maxPrepWeekend: 30 } }),
    );
    const swapped = r.assignments.map((a) => a.recipeId).filter((id) => !id?.startsWith('cara'));
    expect(swapped.length).toBeGreaterThan(0);
    swapped.forEach((id) => expect(id).toMatch(/^rapida-/));
  });

  it('es determinista', () => {
    expect(fitBudget(base(50))).toEqual(fitBudget(base(50)));
  });

  it('al sustituir la principal limpia la alternativa y la guarnición', () => {
    const start = assigned(dearIds).map((a, i) =>
      i === 0 ? { ...a, altRecipeId: 'barata-6', altAttendeeIds: ['p1'], sideRecipeId: 'barata-5' } : a,
    );
    const r = fitBudget(base(1, { assignments: start }));
    const swapped = r.assignments.filter((a) => a.recipeId?.startsWith('barata'));
    expect(swapped.length).toBeGreaterThan(0);
    for (const a of swapped) {
      expect(a.altRecipeId ?? null).toBeNull();
      expect(a.altAttendeeIds ?? []).toEqual([]);
      expect(a.sideRecipeId ?? null).toBeNull();
    }
  });

  it('un plato barato que pide guarnición llega con ella puesta', () => {
    const wanting = cheap.map((r) => ({ ...r, tags: ['pide_guarnicion'] }));
    const side = recipe('patatas', 'guarnicion', [['patata', 100]]);
    const r = fitBudget(base(1, { recipes: [...dear, ...wanting, side] }));
    const swapped = r.assignments.filter((a) => a.recipeId?.startsWith('barata'));
    expect(swapped.length).toBeGreaterThan(0);
    swapped.forEach((a) => expect(a.sideRecipeId).toBe('patatas'));
  });

  it('el total coincide con la lista de lo devuelto, con alternativas y guarniciones', () => {
    const recipes = [
      ...dear.map((r, i) => (i % 2 ? { ...r, tags: ['pide_guarnicion'] } : r)),
      ...cheap.map((r, i) => (i % 2 ? r : { ...r, tags: ['pide_guarnicion'] })),
      recipe('trampa', 't1', [['alergeno', 500]]),
      recipe('patatas', 'guarnicion', [['patata', 300]]),
      recipe('tacos', 'guarnicion', [['solomillo', 100]]),
    ];
    const ppl = [person('p1', { allergens: ['gluten'] }), person('p2'), person('p3')];
    for (let seed = 1; seed <= 15; seed++) {
      const slots = week(['p1', 'p2', 'p3'], 3);
      const input = { recipes, ingredients, people: ppl, pantry: [], products };
      const assignments = generateWeekMenu({ ...input, slots, recentRecipeIds: [], seed });
      for (const budget of [1, 60]) {
        const r = fitBudget({ ...input, seed, assignments, budget });
        expect(r.total).toBe(buildShoppingList({ ...input, assignments: r.assignments }).total);
      }
    }
  });
});
