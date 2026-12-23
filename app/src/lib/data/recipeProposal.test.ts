import { describe, expect, it } from 'vitest';

import { CATEGORY_OPTIONS } from '../../components/menu/categories';

// La validación vive con la Edge Function; aquí es donde hay corredor de pruebas.
import { CATEGORIES, validateProposal, withoutNames, type CatalogIngredient } from '../../../../supabase/functions/generar-receta/validar';
import { validateRecipeForm } from './ownRecipeForm';

const ing = (slug: string, name: string, unit: 'g' | 'ml' | 'ud' = 'g', allergens: string[] = []): CatalogIngredient => ({
  id: `id-${slug}`,
  slug,
  name,
  unit,
  allergens,
});
const catalog = [
  ing('arroz', 'Arroz'),
  ing('leche', 'Leche', 'ml', ['lactosa']),
  ing('leche_coco', 'Leche de coco', 'ml'),
  ing('huevo', 'Huevos', 'ud', ['huevo']),
];
const good = {
  title: 'Arroz con coco',
  category: 'arroz',
  prepMinutes: 30,
  mealSlots: ['comida'],
  ingredients: [
    { slug: 'arroz', amount: 300 },
    { slug: 'leche_coco', amount: 200 },
    { slug: 'arroz', amount: 20 },
  ],
  steps: ['Cuece el arroz con la leche de coco.', ' '],
};
const run = (patch: object, forbidden = ['lactosa']) => validateProposal({ ...good, ...patch }, catalog, forbidden, 4);

describe('validateProposal', () => {
  it('devuelve un formulario que se puede guardar', () => {
    const r = run({});
    if (!('recipe' in r)) throw new Error(r.error);
    expect(r.recipe.ingredients).toEqual([
      { ingredientId: 'id-arroz', amount: 320 },
      { ingredientId: 'id-leche_coco', amount: 200 },
    ]);
    expect(r.recipe.steps).toHaveLength(1);
    expect(validateRecipeForm({ ...r.recipe, mealSlots: ['comida'], servings: 4, extras: [] })).toBeNull();
  });

  it('rechaza alérgenos del hogar, aunque solo se nombren en los pasos', () => {
    expect(run({ ingredients: [{ slug: 'leche', amount: 100 }] })).toHaveProperty('error');
    expect(run({ steps: ['Añade un chorrito de leche.'] })).toHaveProperty('error');
    expect(run({ title: 'Arroz con huevos' }, ['huevo'])).toHaveProperty('error');
    expect(run({ steps: ['Bate el huevo.'] }, ['huevo'])).toHaveProperty('error');
    expect(run({ steps: ['Añade un chorrito de leche.'] }, [])).toHaveProperty('recipe');
  });

  it('rechaza lo que no está en el catálogo y los datos sin sentido', () => {
    for (const patch of [
      { ingredients: [{ slug: 'trufa', amount: 1 }] },
      { ingredients: [{ slug: 'arroz', amount: 0 }] },
      { ingredients: [{ slug: 'arroz', amount: '100' }] },
      { ingredients: [{ slug: 'arroz', amount: 9000 }] },
      { ingredients: [] },
      { title: ' ' },
      { category: 'postre' },
      { mealSlots: ['merienda'] },
      { steps: [] },
    ]) {
      expect(run(patch)).toHaveProperty('error');
    }
    expect(validateProposal(null, catalog, [], 4)).toHaveProperty('error');
  });
});

describe('withoutNames', () => {
  it('quita los nombres de las personas del hogar, con o sin acentos', () => {
    expect(withoutNames('Algo rico para Lucía y lucia, con arroz', ['Lucía'])).toBe('Algo rico para y , con arroz');
  });
});

describe('categorías', () => {
  it('son las del formulario de receta', () => expect(CATEGORIES).toEqual(CATEGORY_OPTIONS.map(([key]) => key)));
});
