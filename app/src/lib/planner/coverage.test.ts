import { describe, expect, it } from 'vitest';

import { pantryCoverage } from './pantry';
import type { Ingredient, Recipe } from './types';

const ing = (id: string, aisle = 'verdura'): Ingredient => ({
  id, slug: id, name: id, unit: 'g', gramsPerUnit: null, allergens: [], aisle,
});

describe('pantryCoverage', () => {
  it('cuenta solo ingredientes principales que hay en la despensa', () => {
    const recipe: Recipe = {
      id: 'r', title: 'r', category: null, mealSlots: ['comida'],
      ingredients: [
        { ingredientId: 'a', amountPerServing: 1, optional: false },
        { ingredientId: 'b', amountPerServing: 1, optional: false },
        { ingredientId: 'sal', amountPerServing: 1, optional: false },
        { ingredientId: 'c', amountPerServing: 1, optional: true },
      ],
    };
    const ings = [ing('a'), ing('b'), ing('sal', 'aceites_especias'), ing('c')];
    const pantry = [
      { ingredientId: 'a', amount: 10 },
      { ingredientId: 'b', amount: 0 },
      { ingredientId: 'sal', amount: 100 },
      { ingredientId: 'c', amount: 5 },
    ];
    expect(pantryCoverage(recipe, ings, pantry)).toEqual({ have: 1, total: 2 });
  });
});
