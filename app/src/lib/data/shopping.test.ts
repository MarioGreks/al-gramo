import { describe, expect, it } from 'vitest';

import type { ShoppingItemRow } from '@/lib/database.types';
import { buildShoppingList } from '@/lib/planner';
import { ing, prod } from '@/lib/planner/fixtures';

import {
  compareTotals,
  detailLine,
  formatAmount,
  formatPrice,
  listToRows,
  normalizeAisle,
  packageLabel,
  purchasedAmount,
  rowsToEntries,
  sortEntries,
  summarize,
  type ShoppingEntry,
} from './shoppingRows';

function row(over: Partial<ShoppingItemRow>): ShoppingItemRow {
  return {
    id: 'r1',
    created_at: '',
    household_id: 'h',
    menu_id: 'm',
    ingredient_id: null,
    custom_name: null,
    product_id: null,
    needed_amount: null,
    unit: null,
    packages: null,
    estimated_price: null,
    aisle: null,
    checked: false,
    checked_by: null,
    checked_at: null,
    ...over,
  };
}

const lentejas = ing('lentejas', { name: 'Lentejas', aisle: 'despensa' });
const lentejasProd = prod('lentejas', 1000, 'g', 1.5, 'p-len');

describe('formatos', () => {
  it('cantidades con coma y unidades grandes', () => {
    expect(formatAmount(210, 'g')).toBe('210 g');
    expect(formatAmount(1000, 'g')).toBe('1 kg');
    expect(formatAmount(1500, 'g')).toBe('1,5 kg');
    expect(formatAmount(2000, 'ml')).toBe('2 l');
    expect(formatAmount(1, 'ud')).toBe('1 unidad');
    expect(formatAmount(3, 'ud')).toBe('3 unidades');
  });

  it('precio y paquetes', () => {
    expect(formatPrice(38.4)).toBe('38,40 €');
    expect(packageLabel(1, 1000, 'g')).toBe('1 paquete de 1 kg');
    expect(packageLabel(2, 500, 'g')).toBe('2 paquetes de 500 g');
  });

  it('pasillos desconocidos van a Otros', () => {
    expect(normalizeAisle('carne')).toBe('carne');
    expect(normalizeAisle('inventado')).toBe('otros');
    expect(normalizeAisle(null)).toBe('otros');
  });
});

describe('rowsToEntries', () => {
  const entries = rowsToEntries(
    [
      row({ id: 'a', ingredient_id: lentejas.id, product_id: 'p-len', needed_amount: 210, unit: 'g', packages: 1, estimated_price: 1.5, aisle: 'despensa' }),
      row({ id: 'b', custom_name: 'Papel de cocina' }),
      row({ id: 'c', ingredient_id: lentejas.id, needed_amount: 50, unit: 'g' }),
    ],
    new Map([[lentejas.id, lentejas]]),
    new Map([['p-len', { ...lentejasProd, name: 'Lentejas pardinas Hacendado' }]]),
  );

  it('distingue producto, suelto y recordatorio', () => {
    expect(entries.map((e) => e.kind)).toEqual(['product', 'custom', 'missing']);
    expect(entries[0].name).toBe('Lentejas pardinas Hacendado');
    expect(entries[1].aisle).toBe('otros');
    expect(entries[2].name).toBe('Lentejas');
  });

  it('línea de detalle', () => {
    expect(detailLine(entries[0])).toBe('Usas 210 g · paquete de 1 kg');
    expect(detailLine(entries[1])).toBe('');
    expect(detailLine(entries[2])).toBe('Necesitas 50 g');
  });

  it('detalle con varios paquetes', () => {
    expect(detailLine({ ...entries[0], neededAmount: 1200, packages: 2 })).toBe('Usas 1,2 kg · 2 paquetes de 1 kg');
    expect(detailLine({ ...entries[0], neededAmount: 70, packageAmount: 210, packages: 1 })).toBe('Usas 70 g · paquete de 210 g');
  });

  it('detalle por unidades usa el nombre del ingrediente con fracciones', () => {
    const base = { ...entries[0], packages: 1, packageAmount: 150, packageUnit: 'g' as const, unit: 'ud' as const };
    expect(detailLine({ ...base, forName: 'Diente de ajo', neededAmount: 4.5 })).toBe('Usas 4½ dientes de ajo · paquete de 150 g');
    expect(detailLine({ ...base, forName: 'Limón', neededAmount: 1.25, packageAmount: 210 })).toBe('Usas 1¼ limones · paquete de 210 g');
    expect(detailLine({ ...base, forName: 'Huevo', neededAmount: 1 })).toBe('Usas 1 huevo · paquete de 150 g');
    expect(detailLine({ ...base, kind: 'missing', forName: 'Limón', neededAmount: 2 })).toBe('Necesitas 2 limones');
  });

  it('importe dividido entre carro y pendiente', () => {
    const s = summarize([{ ...entries[0], checked: true, price: 2 }, { ...entries[0], id: 'z', price: 3.25 }, entries[1]]);
    expect(s.checkedTotal).toBe(2);
    expect(s.pendingTotal).toBe(3.25);
    expect(s.total).toBe(5.25);
  });

  it('resumen no cuenta recordatorios', () => {
    const s = summarize(entries);
    expect(s).toEqual({ total: 1.5, count: 2, checkedTotal: 0, pendingTotal: 1.5, allDone: false });
    expect(summarize(entries.filter((e) => e.kind !== 'missing').map((e) => ({ ...e, checked: true }))).allDone).toBe(true);
    expect(summarize([]).allDone).toBe(false);
  });
});

describe('sortEntries', () => {
  it('pasillos en orden y tachadas al final de su pasillo', () => {
    const base = { kind: 'product', ingredientId: null, productId: null, forName: null, neededAmount: 1, unit: 'g', packages: 1, packageAmount: null, packageUnit: null, price: 0 } as const;
    const mk = (id: string, name: string, aisle: string, checked: boolean): ShoppingEntry => ({ ...base, id, name, aisle, checked });
    const sorted = sortEntries([
      mk('1', 'Arroz', 'despensa', true),
      mk('2', 'Zanahoria', 'fruta_verdura', false),
      mk('3', 'Azúcar', 'despensa', false),
      mk('4', 'Sal', 'otros', false),
    ]);
    expect(sorted.map((e) => e.id)).toEqual(['2', '3', '1', '4']);
  });
});

describe('listToRows y despensa', () => {
  it('genera filas de producto y de recordatorio', () => {
    const sin = ing('trufa', { aisle: 'despensa' });
    const list = buildShoppingList({
      assignments: [{ date: '2026-12-01', slot: 'comida', recipeId: 'r', attendeeIds: ['p'] }],
      recipes: [
        { id: 'r', title: 'x', category: null, mealSlots: ['comida'], ingredients: [
          { ingredientId: lentejas.id, amountPerServing: 200, optional: false },
          { ingredientId: sin.id, amountPerServing: 5, optional: false },
        ] },
      ],
      ingredients: [lentejas, sin],
      people: [{ id: 'p', portionFactor: 1, allergens: [], dislikedIngredientIds: [] }],
      pantry: [],
      products: [lentejasProd],
    });
    const rows = listToRows('h', 'm', list, [lentejas, sin]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ product_id: 'p-len', needed_amount: 200, packages: 1, custom_name: null });
    expect(rows[1]).toMatchObject({ ingredient_id: sin.id, product_id: null, aisle: 'despensa' });
  });

  it('comprar suma paquetes en la unidad del ingrediente', () => {
    const added = purchasedAmount({ packages: 2 }, { packageAmount: 500, packageUnit: 'g' }, lentejas);
    expect(added).toBe(1000);
  });
});

describe('comparador de súperes', () => {
  const azafran = ing('azafran', { name: 'Azafrán' });
  const entry = (over: Partial<ShoppingEntry>) =>
    ({ ...rowsToEntries([row({})], new Map(), new Map())[0], kind: 'product', ...over }) as ShoppingEntry;
  const entries = [
    entry({ ingredientId: lentejas.id, neededAmount: 1200 }),
    entry({ kind: 'missing', ingredientId: azafran.id, neededAmount: 1 }),
    entry({ kind: 'custom', name: 'Papel de cocina', price: 3 }),
  ];
  const a = { id: 's-a', slug: 'a', name: 'A', products: [prod('lentejas', 1000, 'g', 1.5), prod('azafran', 2, 'g', 2)] };
  const b = { id: 's-b', slug: 'b', name: 'B', products: [prod('lentejas', 500, 'g', 0.8)] };

  it('calcula la misma lista con los paquetes y precios de cada súper, sin cosas sueltas', () => {
    expect(compareTotals(entries, [lentejas, azafran], [a, b, { id: 's-c', slug: 'c', name: 'C', products: [] }])).toEqual([
      { id: 's-a', slug: 'a', name: 'A', total: 5, missing: 0, best: true },
      // Más barato, pero le falta un ingrediente: no se marca como el mejor.
      { id: 's-b', slug: 'b', name: 'B', total: 2.4, missing: 1, best: false },
    ]);
  });

  it('con lo mismo disponible, el mejor es el más barato', () => {
    const totals = compareTotals(entries.slice(0, 1), [lentejas], [a, b]);
    expect(totals.find((t) => t.best)?.slug).toBe('b');
  });
});
