import { describe, expect, it } from 'vitest';
import { ing, person, prod, recipe } from './fixtures';
import { buildShoppingList } from './shopping';
import type { MenuAssignment } from './types';

const people = [person('n'), person('g', { portionFactor: 1.3 }), person('p', { portionFactor: 0.75 })];
const all = ['n', 'g', 'p']; // 3,05 raciones

const ingredients = [
  ing('arroz', { aisle: 'despensa', name: 'Arroz' }),
  ing('huevo', { unit: 'ud', aisle: 'lacteos_huevos', name: 'Huevo' }),
  ing('ajo', { unit: 'ud', gramsPerUnit: 5, aisle: 'fruta_verdura', name: 'Ajo' }),
  ing('cebolla', { aisle: 'fruta_verdura', name: 'Cebolla' }),
  ing('cebolleta', { aisle: 'fruta_verdura', name: 'Cebolleta' }),
  ing('azafran', { aisle: 'aceites_especias', name: 'Azafrán' }),
  ing('leche', { unit: 'ml', aisle: 'lacteos_huevos', name: 'Leche' }),
  ing('sal', { name: 'Sal' }),
];

function assign(recipeId: string, attendeeIds = all, date = '2026-11-30'): MenuAssignment {
  return { date, slot: 'comida', recipeId, attendeeIds };
}

function build(
  recipes: ReturnType<typeof recipe>[],
  assignments: MenuAssignment[],
  extra: Partial<Parameters<typeof buildShoppingList>[0]> = {},
) {
  return buildShoppingList({
    assignments,
    recipes,
    ingredients,
    people,
    pantry: [],
    products: [],
    preferredProductByIngredient: {},
    staples: [],
    ...extra,
  });
}

describe('buildShoppingList', () => {
  it('suma las raciones por persona (1 + 1,3 + 0,75 = 3,05) y calcula paquetes y sobra', () => {
    const r = recipe('r', 'arroz', [['arroz', 100]]);
    const { items, total } = build([r], [assign('r')], { products: [prod('arroz', 1000, 'g', 1.5)] });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      neededAmount: 305,
      packages: 1,
      estimatedPrice: 1.5,
      leftoverAmount: 695,
      unit: 'g',
      aisle: 'despensa',
    });
    expect(total).toBe(1.5);
  });

  it('redondea hacia arriba los paquetes', () => {
    const r = recipe('r', 'arroz', [['arroz', 100]]);
    const { items } = build([r], [assign('r'), assign('r', all, '2026-12-01'), assign('r', all, '2026-12-02')], {
      products: [prod('arroz', 500, 'g', 1)],
    });
    // 915 g → 2 paquetes de 500
    expect(items[0]).toMatchObject({ neededAmount: 915, packages: 2, leftoverAmount: 85, estimatedPrice: 2 });
  });

  it('ignora los ingredientes opcionales', () => {
    const r = recipe('r', 'arroz', [['arroz', 100], ['sal', 5, true]]);
    const { items } = build([r], [assign('r')], {
      products: [prod('arroz', 1000, 'g', 1.5), prod('sal', 1000, 'g', 0.5)],
    });
    expect(items.map((i) => i.ingredientId)).toEqual(['i-arroz']);
  });

  it('resta la despensa y no compra si queda cubierto', () => {
    const r = recipe('r', 'arroz', [['arroz', 100]]);
    const products = [prod('arroz', 1000, 'g', 1.5)];
    const parcial = build([r], [assign('r')], { products, pantry: [{ ingredientId: 'i-arroz', amount: 100 }] });
    expect(parcial.items[0].neededAmount).toBe(205);
    const cubierto = build([r], [assign('r')], { products, pantry: [{ ingredientId: 'i-arroz', amount: 400 }] });
    expect(cubierto.items).toEqual([]);
    expect(cubierto.total).toBe(0);
  });

  it('usa el producto preferido aunque sea más caro', () => {
    const r = recipe('r', 'arroz', [['arroz', 100]]);
    const barato = prod('arroz', 1000, 'g', 1.2, 'barato');
    const caro = prod('arroz', 1000, 'g', 2.9, 'marca');
    const { items } = build([r], [assign('r')], {
      products: [barato, caro],
      preferredProductByIngredient: { 'i-arroz': 'marca' },
    });
    expect(items[0].productId).toBe('marca');
    expect(items[0].estimatedPrice).toBe(2.9);
  });

  it('sin preferido elige el menor coste total: paquete grande si sale más barato', () => {
    const r = recipe('r', 'arroz', [['arroz', 230]]); // 701,5 g
    const grande = prod('arroz', 1000, 'g', 1.5, 'grande');
    const pequeno = prod('arroz', 250, 'g', 0.6, 'pequeno'); // 3 × 0,6 = 1,8
    const { items } = build([r], [assign('r')], { products: [pequeno, grande] });
    expect(items[0]).toMatchObject({ productId: 'grande', packages: 1 });
  });

  it('sin preferido elige el paquete pequeño cuando el redondeo lo hace más barato', () => {
    const r = recipe('r', 'arroz', [['arroz', 100]]); // 305 g
    const grande = prod('arroz', 1000, 'g', 1.5, 'grande');
    const pequeno = prod('arroz', 250, 'g', 0.5, 'pequeno'); // 2 × 0,5 = 1
    const { items } = build([r], [assign('r')], { products: [grande, pequeno] });
    expect(items[0]).toMatchObject({ productId: 'pequeno', packages: 2, estimatedPrice: 1 });
  });

  it('a igual coste total elige el que menos sobra', () => {
    const r = recipe('r', 'arroz', [['arroz', 100]]); // 305 g
    const a = prod('arroz', 500, 'g', 1, 'a'); // 1 paquete, sobra 195
    const b = prod('arroz', 400, 'g', 1, 'b'); // 1 paquete, sobra 95
    const { items } = build([r], [assign('r')], { products: [a, b] });
    expect(items[0].productId).toBe('b');
  });

  it('huevos: receta en ud y producto en ud', () => {
    const r = recipe('r', 'huevo', [['huevo', 2]]); // 6,1 ud
    const { items } = build([r], [assign('r')], {
      products: [prod('huevo', 12, 'ud', 2.5), prod('huevo', 6, 'ud', 1.6)],
    });
    expect(items[0]).toMatchObject({ unit: 'ud', neededAmount: 6.1, packages: 1, estimatedPrice: 2.5 });
    expect(items[0].leftoverAmount).toBe(5.9);
  });

  it('ajo en ud con producto en g convierte con los gramos por unidad', () => {
    const r = recipe('r', 'verdura', [['ajo', 1]]); // 3,05 ud = 15,25 g
    const { items } = build([r], [assign('r')], { products: [prod('ajo', 100, 'g', 1)] });
    expect(items[0]).toMatchObject({ unit: 'ud', neededAmount: 3.05, packages: 1 });
    expect(items[0].leftoverAmount).toBe(16.95); // 100 g = 20 ud
  });

  it('sustituye cebolleta por cebolla y lo indica', () => {
    const r = recipe('r', 'verdura', [['cebolleta', 20]]);
    const { items, missing } = build([r], [assign('r')], { products: [prod('cebolla', 1000, 'g', 1.2)] });
    expect(missing).toEqual([]);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ ingredientId: 'i-cebolla', substitutesFor: ['i-cebolleta'], neededAmount: 61 });
  });

  it('une lo sustituido con lo que ya se compra del sustituto en un solo artículo', () => {
    const r = recipe('r', 'verdura', [['cebolleta', 20], ['cebolla', 30]]);
    const { items } = build([r], [assign('r')], { products: [prod('cebolla', 1000, 'g', 1.2)] });
    expect(items).toHaveLength(1);
    expect(items[0].neededAmount).toBe(152.5); // (20 + 30) × 3,05
  });

  it('lo que no tiene producto ni sustituto va a missing', () => {
    const r = recipe('r', 'arroz', [['arroz', 100], ['azafran', 0.1]]);
    const { items, missing, total } = build([r], [assign('r')], { products: [prod('arroz', 1000, 'g', 1.5)] });
    expect(items.map((i) => i.ingredientId)).toEqual(['i-arroz']);
    expect(missing).toEqual([{ ingredientId: 'i-azafran', neededAmount: 0.31, unit: 'g' }]);
    expect(total).toBe(1.5);
  });

  it('suma los básicos fijos aunque no haya menú', () => {
    const { items } = build([], [], {
      products: [prod('leche', 1000, 'ml', 0.9)],
      staples: [{ ingredientId: 'i-leche', weeklyAmount: 2000 }],
    });
    expect(items[0]).toMatchObject({ ingredientId: 'i-leche', neededAmount: 2000, packages: 2, estimatedPrice: 1.8 });
  });

  it('suma los básicos fijos a lo que pide el menú', () => {
    const r = recipe('r', 'arroz', [['arroz', 100]]);
    const { items } = build([r], [assign('r')], {
      products: [prod('arroz', 1000, 'g', 1.5)],
      staples: [{ ingredientId: 'i-arroz', weeklyAmount: 500 }],
    });
    expect(items[0].neededAmount).toBe(805);
  });

  it('ordena por pasillo y luego por nombre, y el total suma los precios', () => {
    const r = recipe('r', 'mix', [['arroz', 10], ['leche', 10], ['cebolla', 10], ['ajo', 1]]);
    const { items, total } = build([r], [assign('r')], {
      products: [
        prod('arroz', 1000, 'g', 1.5),
        prod('leche', 1000, 'ml', 0.9),
        prod('cebolla', 1000, 'g', 1.2),
        prod('ajo', 100, 'g', 1),
      ],
    });
    expect(items.map((i) => i.ingredientId)).toEqual(['i-ajo', 'i-cebolla', 'i-leche', 'i-arroz']);
    expect(total).toBe(4.6);
  });

  it('el desayuno entra en la lista solo si está puesto', () => {
    const recipes = [recipe('r', 'arroz', [['arroz', 100]]), recipe('d', 'desayuno', [['leche', 200]], ['desayuno'])];
    const breakfast = (recipeId: string | null): MenuAssignment => ({
      date: '2026-12-05',
      slot: 'desayuno',
      recipeId,
      attendeeIds: ['n'],
    });
    const needs = (assignments: MenuAssignment[]) => build(recipes, assignments).missing.map((m) => m.ingredientId).sort();
    expect(needs([assign('r'), breakfast('d')])).toEqual(['i-arroz', 'i-leche']);
    expect(needs([assign('r'), breakfast(null)])).toEqual(['i-arroz']);
  });

  it('ignora huecos sin receta', () => {
    const { items } = build([], [{ date: '2026-11-30', slot: 'cena', recipeId: null, attendeeIds: all }]);
    expect(items).toEqual([]);
  });
});

describe('buildShoppingList: alternativa y guarnición', () => {
  it('suma principal, alternativa y guarnición con las raciones de cada parte', () => {
    const recipes = [
      recipe('main', 'a', [['arroz', 100]]),
      recipe('alt', 'b', [['cebolla', 100]]),
      recipe('side', 'guarnicion', [['sal', 10]]),
    ];
    const a: MenuAssignment = {
      ...assign('main'),
      altRecipeId: 'alt',
      altAttendeeIds: ['p'],
      sideRecipeId: 'side',
    };
    const need = (id: string) => build(recipes, [a]).missing.find((m) => m.ingredientId === id)?.neededAmount;
    expect(need('i-arroz')).toBeCloseTo(100 * 2.3);
    expect(need('i-cebolla')).toBeCloseTo(100 * 0.75);
    expect(need('i-sal')).toBeCloseTo(10 * 3.05);
  });
});
