import { describe, expect, it } from 'vitest';

import { ing, person, prod, recipe } from '@/lib/planner/fixtures';

import { cookingChanges, pantryAfterMeals, toAssignment } from './cooking';
import type { MenuMealInfo } from './menus';

const meal: MenuMealInfo = {
  id: 'm1',
  date: '2026-11-30',
  slot: 'comida',
  recipeId: 'main',
  cookedAt: null,
  attendeeIds: ['p1', 'p2'],
  sideRecipeId: 'side',
  altRecipeId: 'alt',
  altAttendeeIds: ['p2'],
};

describe('toAssignment', () => {
  it('copia guarnición y alternativa', () => {
    expect(toAssignment(meal)).toMatchObject({ recipeId: 'main', sideRecipeId: 'side', altRecipeId: 'alt', altAttendeeIds: ['p2'] });
  });
});

describe('cookingChanges', () => {
  it('suma principal, alternativa y guarnición encadenando la despensa', () => {
    const recipes = [
      recipe('main', 'carne', [['pollo', 100]]),
      recipe('alt', 'pescado', [['pollo', 50], ['merluza', 80]]),
      recipe('side', 'guarnicion', [['pollo', 10]]),
    ];
    const pantry = [
      { ingredientId: 'i-pollo', amount: 1000 },
      { ingredientId: 'i-merluza', amount: 1000 },
    ];
    const { changes, pantry: next } = cookingChanges(meal, recipes, [person('p1'), person('p2')], pantry);
    // pollo: principal p1 (100) + alt p2 (50) + guarnición p1+p2 (20)
    expect(changes.find((c) => c.ingredientId === 'i-pollo')?.delta).toBe(-170);
    expect(changes.find((c) => c.ingredientId === 'i-merluza')?.delta).toBe(-80);
    expect(next.find((p) => p.ingredientId === 'i-pollo')?.amount).toBe(830);
  });
});

const plain: MenuMealInfo = { ...meal, sideRecipeId: null, altRecipeId: null, altAttendeeIds: [] };
const people = [person('p1'), person('p2')];

describe('cocinar con sustituto', () => {
  const catalog = { ingredients: [ing('cebolla'), ing('cebolleta')], products: [prod('cebolla', 1000, 'g', 1.2)] };
  const recipes = [recipe('main', 'verdura', [['cebolleta', 20]])];

  it('cocinar con cebolleta resta la cebolla comprada', () => {
    const { changes } = cookingChanges(plain, recipes, people, [{ ingredientId: 'i-cebolla', amount: 500 }], catalog);
    expect(changes).toEqual([{ ingredientId: 'i-cebolla', delta: -40 }]);
  });

  it('no toca la cebolla si había cebolleta suficiente', () => {
    const pantry = [
      { ingredientId: 'i-cebolleta', amount: 100 },
      { ingredientId: 'i-cebolla', amount: 500 },
    ];
    const { changes } = cookingChanges(plain, recipes, people, pantry, catalog);
    expect(changes).toEqual([{ ingredientId: 'i-cebolleta', delta: -40 }]);
  });
});

describe('pantryAfterMeals', () => {
  const recipes = [recipe('main', 'arroz', [['arroz', 200]])];
  const pantry = [{ ingredientId: 'i-arroz', amount: 1000 }];

  it('reserva lo que gastarán las comidas pendientes', () => {
    const meals = [plain, { ...plain, id: 'm2' }];
    expect(pantryAfterMeals(meals, recipes, people, pantry)[0].amount).toBe(200);
  });

  it('no baja de 0', () => {
    const meals = [plain, plain, plain];
    expect(pantryAfterMeals(meals, recipes, people, pantry)[0].amount).toBe(0);
  });
});
