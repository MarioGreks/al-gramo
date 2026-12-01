import { describe, expect, it } from 'vitest';

import { person, recipe } from '@/lib/planner/fixtures';

import { cookingChanges, toAssignment } from './cooking';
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
