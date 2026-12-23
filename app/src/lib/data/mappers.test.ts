import { describe, expect, it } from 'vitest';

import { recipesOfHousehold } from '@/lib/planner';

import type {
  Ingredient as IngredientRow,
  PantryItem as PantryRow,
  Person as PersonRow,
  Product as ProductRow,
  Recipe as RecipeRow,
  RecipeIngredient as RecipeIngredientRow,
} from '@/lib/database.types';

import {
  mapIngredient,
  mapPantryItem,
  mapPerson,
  mapProduct,
  mapProducts,
  mapRecipe,
  mapRecipes,
  toRecipePhoto,
} from './mappers';

const recipeRow: RecipeRow = {
  id: 'r1',
  created_at: '2026-01-01T00:00:00Z',
  title: 'Lentejas',
  description: null,
  steps: [],
  base_servings: 1,
  prep_minutes: null,
  meal_slots: ['comida'],
  category: null,
  tags: [],
  photo_url: null,
  photo_credit: null,
  photo_title: null,
  photo_license: null,
  photo_license_url: null,
  photo_source_url: null,
  source: 'base',
  extra_ingredients: [],
  household_id: null,
};

const ri = (recipe_id: string, ingredient_id: string, grams: number, optional = false): RecipeIngredientRow => ({
  recipe_id,
  ingredient_id,
  grams_per_serving: grams,
  optional,
});

const productRow: ProductRow = {
  id: 'p1',
  created_at: '2026-01-01T00:00:00Z',
  supermarket_id: 's1',
  external_id: 'x',
  name: 'Huevos 12 ud',
  brand: null,
  package_amount: 12,
  package_unit: 'ud',
  price: 2.4,
  unit_price: 0.2,
  ingredient_id: 'i1',
  category_path: null,
  image_url: null,
  is_active: true,
  updated_at: '2026-01-01T00:00:00Z',
};

describe('mapIngredient', () => {
  it('convierte unidades y deja gramsPerUnit en null si no hay', () => {
    const row: IngredientRow = {
      id: 'i1',
      slug: 'huevo',
      name: 'Huevo',
      category: 'huevos',
      aisle: 'Huevos',
      unit: 'ud',
      grams_per_unit: 60,
      allergens: ['huevo'],
    };
    expect(mapIngredient(row)).toEqual({
      id: 'i1',
      slug: 'huevo',
      name: 'Huevo',
      unit: 'ud',
      gramsPerUnit: 60,
      allergens: ['huevo'],
      aisle: 'Huevos',
    });
    expect(mapIngredient({ ...row, unit: 'g', grams_per_unit: null }).gramsPerUnit).toBeNull();
  });
});

describe('mapRecipe', () => {
  it('marca hasExtras con ingredientes escritos a mano', () => {
    expect(mapRecipe({ ...recipeRow, extra_ingredients: ['salsa de ostras'] }, []).hasExtras).toBe(true);
    expect(mapRecipe(recipeRow, []).hasExtras).toBe(false);
  });

  it('rellena prepMinutes desde prep_minutes', () => {
    expect(mapRecipe({ ...recipeRow, prep_minutes: 25 }, []).prepMinutes).toBe(25);
  });

  it('incluye ingredientes con su cantidad por ración y opcional', () => {
    const recipe = mapRecipe(recipeRow, [ri('r1', 'i1', 80), ri('r1', 'i2', 5, true)]);
    expect(recipe).toEqual({
      id: 'r1',
      title: 'Lentejas',
      category: null,
      mealSlots: ['comida'],
      prepMinutes: null,
      source: 'base',
      tags: [],
      householdId: null,
      hasExtras: false,
      ingredients: [
        { ingredientId: 'i1', amountPerServing: 80, optional: false },
        { ingredientId: 'i2', amountPerServing: 5, optional: true },
      ],
    });
  });

  it('recipesOfHousehold deja las base y las del hogar, no las de otros hogares', () => {
    const base = mapRecipe(recipeRow, []);
    const mine = mapRecipe({ ...recipeRow, id: 'r2', household_id: 'h1' }, []);
    const other = mapRecipe({ ...recipeRow, id: 'r3', household_id: 'h2' }, []);
    expect(recipesOfHousehold([base, mine, other], 'h1').map((r) => r.id)).toEqual(['r1', 'r2']);
  });

  it('receta sin ingredientes y cantidades numéricas en texto', () => {
    expect(mapRecipe(recipeRow, []).ingredients).toEqual([]);
    const textual = { ...ri('r1', 'i1', 0), grams_per_serving: '12.5' as unknown as number };
    expect(mapRecipe(recipeRow, [textual]).ingredients[0].amountPerServing).toBe(12.5);
  });

  it('mapRecipes reparte los ingredientes entre recetas', () => {
    const other = { ...recipeRow, id: 'r2', title: 'Tortilla', category: 'huevos', meal_slots: ['comida', 'cena'] as RecipeRow['meal_slots'] };
    const recipes = mapRecipes([recipeRow, other], [ri('r2', 'i1', 2), ri('r1', 'i3', 50), ri('r2', 'i4', 100)]);
    expect(recipes[0].ingredients.map((i) => i.ingredientId)).toEqual(['i3']);
    expect(recipes[1].ingredients.map((i) => i.ingredientId)).toEqual(['i1', 'i4']);
    expect(recipes[1].category).toBe('huevos');
    expect(recipes[1].mealSlots).toEqual(['comida', 'cena']);
  });
});

describe('mapPerson y mapPantryItem', () => {
  it('mapea persona con nulls defensivos', () => {
    const row: PersonRow = {
      id: 'a',
      created_at: '',
      household_id: 'h',
      name: 'Persona',
      portion_factor: 1.3,
      allergens: ['lactosa'],
      disliked_ingredient_ids: ['i9'],
      is_active: true,
      icon: null,
    };
    expect(mapPerson(row)).toEqual({
      id: 'a',
      portionFactor: 1.3,
      allergens: ['lactosa'],
      dislikedIngredientIds: ['i9'],
    });
    const nulls = { ...row, allergens: null, disliked_ingredient_ids: null } as unknown as PersonRow;
    expect(mapPerson(nulls)).toMatchObject({ allergens: [], dislikedIngredientIds: [] });
  });

  it('mapea la despensa', () => {
    const row: PantryRow = {
      id: 'x',
      created_at: '',
      household_id: 'h',
      ingredient_id: 'i1',
      amount: 250,
      unit: 'g',
      updated_at: '',
    };
    expect(mapPantryItem(row)).toEqual({ ingredientId: 'i1', amount: 250 });
  });
});

describe('mapProduct', () => {
  it('mapea un producto completo', () => {
    expect(mapProduct(productRow)).toEqual({
      id: 'p1',
      ingredientId: 'i1',
      name: 'Huevos 12 ud',
      packageAmount: 12,
      packageUnit: 'ud',
      price: 2.4,
      unitPrice: 0.2,
    });
  });

  it('calcula unitPrice si falta (€/kg para g, €/ud para ud)', () => {
    const g = mapProduct({ ...productRow, package_amount: 500, package_unit: 'g', price: 1.5, unit_price: null });
    expect(g?.unitPrice).toBeCloseTo(3);
    const ud = mapProduct({ ...productRow, unit_price: null });
    expect(ud?.unitPrice).toBeCloseTo(0.2);
  });

  it('descarta productos sin ingrediente, envase o precio', () => {
    expect(mapProduct({ ...productRow, ingredient_id: null })).toBeNull();
    expect(mapProduct({ ...productRow, package_unit: null })).toBeNull();
    expect(mapProduct({ ...productRow, package_amount: null })).toBeNull();
    expect(mapProduct({ ...productRow, price: null })).toBeNull();
    expect(mapProducts([productRow, { ...productRow, id: 'p2', price: null }])).toHaveLength(1);
    expect(mapProducts([])).toEqual([]);
  });
});

describe('toRecipePhoto', () => {
  const full = {
    photo_url: 'https://x/f.jpg',
    photo_credit: 'Ana',
    photo_license: 'CC BY 4.0',
    photo_source_url: 'https://x/pagina',
  };
  it('exige URL, autor, licencia y fuente', () => {
    expect(toRecipePhoto(full)?.author).toBe('Ana');
    expect(toRecipePhoto({ ...full, photo_credit: null })).toBeNull();
    expect(toRecipePhoto({})).toBeNull();
  });
});
