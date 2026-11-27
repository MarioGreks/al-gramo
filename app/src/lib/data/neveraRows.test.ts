import { describe, expect, it } from 'vitest';

import { ing } from '@/lib/planner/fixtures';

import {
  amountStep,
  amountToText,
  buildNeveraItems,
  formatPantryAmount,
  groupNevera,
  parseAmount,
  searchIngredients,
  staleItems,
} from './neveraRows';

const entry = (slug: string, amount: number, updatedAt = '2026-11-28T10:00:00Z') => ({
  ingredientId: `i-${slug}`,
  amount,
  unit: 'g' as const,
  updatedAt,
});

describe('formatPantryAmount', () => {
  it('pasa a kg y l desde 1000', () => {
    expect(formatPantryAmount(1200, 'g')).toBe('1,2 kg');
    expect(formatPantryAmount(750, 'ml')).toBe('750 ml');
    expect(formatPantryAmount(2000, 'ml')).toBe('2 l');
  });
  it('unidades con "ud"', () => {
    expect(formatPantryAmount(6, 'ud')).toBe('6 ud');
    expect(formatPantryAmount(1.5, 'ud')).toBe('1,5 ud');
  });
});

describe('pasos y números', () => {
  it('paso según unidad', () => {
    expect(amountStep('g')).toBe(50);
    expect(amountStep('ml')).toBe(100);
    expect(amountStep('ud')).toBe(1);
  });
  it('parseAmount acepta coma y rechaza basura', () => {
    expect(parseAmount('1,5')).toBe(1.5);
    expect(parseAmount(' 200 ')).toBe(200);
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('-3')).toBeNull();
    expect(amountToText(1.5)).toBe('1,5');
  });
});

describe('buildNeveraItems y groupNevera', () => {
  const catalog = [
    ing('tomate', { name: 'Tomate', aisle: 'fruta_verdura' }),
    ing('leche', { name: 'Leche', aisle: 'lacteos_huevos' }),
    ing('cebolla', { name: 'Cebolla', aisle: 'fruta_verdura' }),
  ];
  const items = buildNeveraItems(
    [entry('tomate', 100), entry('leche', 500), entry('cebolla', 0), entry('zz', 5), entry('cebolla', 20)],
    catalog,
  );

  it('descarta cantidades 0 e ingredientes desconocidos', () => {
    expect(items.map((i) => i.name)).toEqual(['Tomate', 'Leche', 'Cebolla']);
  });
  it('agrupa por pasillo en el orden de la Lista y por nombre', () => {
    const groups = groupNevera(items);
    expect(groups.map((g) => g.label)).toEqual(['Fruta y verdura', 'Lácteos y huevos']);
    expect(groups[0].items.map((i) => i.name)).toEqual(['Cebolla', 'Tomate']);
  });
});

describe('staleItems', () => {
  it('solo lo que lleva más de 7 días, lo más antiguo primero', () => {
    const base = { name: 'x', aisle: 'otros' };
    const items = [
      { ...entry('a', 1, '2026-11-25T00:00:00Z'), ...base },
      { ...entry('b', 1, '2026-11-10T00:00:00Z'), ...base },
      { ...entry('c', 1, '2026-11-15T00:00:00Z'), ...base },
    ];
    const ids = staleItems(items, new Date('2026-11-28T12:00:00Z')).map((i) => i.ingredientId);
    expect(ids).toEqual(['i-b', 'i-c']);
  });
});

describe('searchIngredients', () => {
  const list = [ing('pimiento', { name: 'Pimiento rojo' }), ing('pan', { name: 'Pan' }), ing('limon', { name: 'Limón' })];
  it('exige 2 letras y no distingue tildes', () => {
    expect(searchIngredients(list, 'p')).toEqual([]);
    expect(searchIngredients(list, 'limon').map((i) => i.slug)).toEqual(['limon']);
    expect(searchIngredients(list, 'pi').map((i) => i.slug)).toEqual(['pimiento']);
  });
});
