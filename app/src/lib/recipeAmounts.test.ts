import { describe, expect, it } from 'vitest';

import { pluralizeName, quarterAmount, unitAmountLabel, unitQuantityLabel } from './amountLabels';
import * as recipeAmounts from './recipeAmounts';

describe('pluralizeName', () => {
  it('pone el plural de nombres sencillos', () => {
    expect(pluralizeName('huevo')).toBe('huevos');
    expect(pluralizeName('pimiento')).toBe('pimientos');
    expect(pluralizeName('cebolleta')).toBe('cebolletas');
    expect(pluralizeName('pan')).toBe('panes');
    expect(pluralizeName('limón')).toBe('limones');
    expect(pluralizeName('nuez')).toBe('nueces');
  });

  it('solo pluraliza la primera palabra', () => {
    expect(pluralizeName('diente de ajo')).toBe('dientes de ajo');
  });

  it('no toca lo que ya es plural', () => {
    expect(pluralizeName('huevos')).toBe('huevos');
  });
});

describe('unitAmountLabel', () => {
  it('usa singular hasta una unidad', () => {
    expect(unitAmountLabel(0.5, 'Limón')).toBe('½ limón');
    expect(unitAmountLabel(1, 'Diente de ajo')).toBe('1 diente de ajo');
  });

  it('usa plural a partir de más de una', () => {
    expect(unitAmountLabel(2, 'Huevo')).toBe('2 huevos');
    expect(unitAmountLabel(3, 'Diente de ajo')).toBe('3 dientes de ajo');
    expect(unitAmountLabel(1.5, 'Limón')).toBe('1 ½ limones');
  });

  it('redondea a medias y nunca baja de media', () => {
    expect(unitAmountLabel(0.1, 'Limón')).toBe('½ limón');
    expect(unitAmountLabel(2.2, 'Huevo')).toBe('2 huevos');
  });

  it('recipeAmounts sigue exportando las mismas funciones', () => {
    expect(recipeAmounts.unitAmountLabel).toBe(unitAmountLabel);
    expect(recipeAmounts.pluralizeName).toBe(pluralizeName);
  });
});

describe('quarterAmount', () => {
  it('redondea al cuarto con fracciones amables', () => {
    expect(quarterAmount(0.25)).toBe('¼');
    expect(quarterAmount(0.74)).toBe('¾');
    expect(quarterAmount(1.25)).toBe('1¼');
    expect(quarterAmount(4.5)).toBe('4½');
    expect(quarterAmount(3)).toBe('3');
  });

  it('nunca baja de un cuarto', () => {
    expect(quarterAmount(0.01)).toBe('¼');
  });
});

describe('unitQuantityLabel', () => {
  it('usa el nombre en plural a partir de más de una unidad', () => {
    expect(unitQuantityLabel(4.5, 'Diente de ajo')).toBe('4½ dientes de ajo');
    expect(unitQuantityLabel(1.25, 'Limón')).toBe('1¼ limones');
  });

  it('usa singular hasta una unidad', () => {
    expect(unitQuantityLabel(1, 'Limón')).toBe('1 limón');
    expect(unitQuantityLabel(0.75, 'Limón')).toBe('¾ limón');
  });
});

describe('buildIngredientLines: lo que falta', () => {
  const people = [{ id: 'p1', portionFactor: 1, allergens: [], dislikedIngredientIds: [] }];
  const ingredients = [
    { id: 'i1', slug: 'tomate-frito', name: 'Tomate frito', unit: 'g' as const, gramsPerUnit: null, allergens: [], aisle: 'conservas' },
  ];
  const recipe = {
    id: 'r1',
    title: 'Macarrones',
    category: null,
    mealSlots: [],
    ingredients: [{ ingredientId: 'i1', amountPerServing: 320, optional: false }],
  } as unknown as Parameters<typeof recipeAmounts.buildIngredientLines>[0];

  it('con 200 g y 320 g necesarios faltan 120', () => {
    const [l] = recipeAmounts.buildIngredientLines(recipe, ['p1'], people, ingredients, [
      { ingredientId: 'i1', amount: 200 },
    ]);
    expect(l.covered).toBe(false);
    expect(l.missing).toBe(120);
  });

  it('con todo cubierto no falta nada', () => {
    const [l] = recipeAmounts.buildIngredientLines(recipe, ['p1'], people, ingredients, [
      { ingredientId: 'i1', amount: 400 },
    ]);
    expect(l.covered).toBe(true);
    expect(l.missing).toBe(0);
  });
});
