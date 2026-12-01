import { describe, expect, it } from 'vitest';

import { buildShoppingList, type Recipe } from '@/lib/planner';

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

describe('receta propia en la lista de la compra', () => {
  // Intencionado (1.4.0): la ración normal vale 1,3, así que «400 g para 4» son 520 g para 4 personas normales.
  it('escala con el factor de ración de cada comensal', () => {
    const recipe: Recipe = {
      id: 'r',
      title: 'Lentejas',
      category: 'legumbre',
      mealSlots: ['comida'],
      householdId: 'h',
      ingredients: toPerServing(base).map((i) => ({ ingredientId: i.ingredientId, amountPerServing: i.gramsPerServing, optional: false })),
    };
    const people = ['p1', 'p2', 'p3', 'p4'].map((id) => ({ id, portionFactor: 1.3, allergens: [], dislikedIngredientIds: [] }));
    const list = buildShoppingList({
      assignments: [{ date: '2026-12-07', slot: 'comida', recipeId: 'r', attendeeIds: people.map((p) => p.id) }],
      recipes: [recipe],
      ingredients: [{ id: 'a', slug: 'lentejas', name: 'Lentejas', unit: 'g', gramsPerUnit: null, allergens: [], aisle: 'despensa' }],
      people,
      pantry: [],
      products: [],
    });
    expect(list.missing).toEqual([{ ingredientId: 'a', neededAmount: 520, unit: 'g' }]);
  });
});
