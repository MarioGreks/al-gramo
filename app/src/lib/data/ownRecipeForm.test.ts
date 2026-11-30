import { describe, expect, it } from 'vitest';

import { toPerServing, validateRecipeForm, type OwnRecipeForm } from './ownRecipeForm';

const base: OwnRecipeForm = {
  title: 'Lentejas',
  category: 'legumbre',
  prepMinutes: null,
  mealSlots: ['comida'],
  servings: 4,
  ingredients: [{ ingredientId: 'a', amount: 400 }],
  extras: [],
  steps: [],
};

describe('toPerServing', () => {
  it('reparte por personas y suma los repetidos', () => {
    const r = toPerServing({
      servings: 4,
      ingredients: [
        { ingredientId: 'a', amount: 200 },
        { ingredientId: 'b', amount: 2 },
        { ingredientId: 'a', amount: 200 },
      ],
    });
    expect(r).toEqual([
      { ingredientId: 'a', gramsPerServing: 100 },
      { ingredientId: 'b', gramsPerServing: 0.5 },
    ]);
  });
});

describe('validateRecipeForm', () => {
  it('acepta un formulario correcto', () => expect(validateRecipeForm(base)).toBeNull());
  it('rechaza nombre vacío, sin ingredientes y cantidades a cero', () => {
    expect(validateRecipeForm({ ...base, title: ' ' })).not.toBeNull();
    expect(validateRecipeForm({ ...base, ingredients: [] })).not.toBeNull();
    expect(validateRecipeForm({ ...base, ingredients: [{ ingredientId: 'a', amount: 0 }] })).not.toBeNull();
  });
  it('vale con solo ingredientes escritos a mano', () => {
    expect(validateRecipeForm({ ...base, ingredients: [], extras: ['sal'] })).toBeNull();
  });
});
