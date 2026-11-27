import { describe, expect, it } from 'vitest';
import { ing, person, prod, recipe } from './fixtures';
import { applyCooking, applyPurchase, markAsLeftovers } from './pantry';
import type { PantryItem } from './types';

const arroz = ing('arroz');
const ajo = ing('ajo', { unit: 'ud', gramsPerUnit: 5 });
const people = [person('a'), person('b', { portionFactor: 1.3 }), person('c', { portionFactor: 0.75 })];

describe('applyPurchase', () => {
  it('suma paquetes × tamaño del paquete', () => {
    const product = prod('arroz', 500, 'g', 1);
    const original: PantryItem[] = [{ ingredientId: arroz.id, amount: 100 }];
    const next = applyPurchase(original, { packages: 2 }, product, arroz);
    expect(next).toEqual([{ ingredientId: arroz.id, amount: 1100 }]);
    expect(original[0].amount).toBe(100); // inmutable
  });

  it('crea la entrada si no existía y convierte a la unidad del ingrediente', () => {
    const product = prod('ajo', 100, 'g', 1);
    const next = applyPurchase([], { packages: 2 }, product, ajo);
    expect(next).toEqual([{ ingredientId: ajo.id, amount: 40 }]);
  });

  it('si no se puede convertir, deja la despensa igual', () => {
    const sinPeso = ing('huevo', { unit: 'ud' });
    const product = prod('huevo', 500, 'g', 1);
    const original: PantryItem[] = [];
    expect(applyPurchase(original, { packages: 1 }, product, sinPeso)).toBe(original);
  });
});

describe('applyCooking', () => {
  const r = recipe('r1', 'arroz', [['arroz', 100], ['ajo', 1], ['sal', 2, true]]);

  it('resta lo usado con las raciones de los comensales (3,05)', () => {
    const pantry: PantryItem[] = [
      { ingredientId: arroz.id, amount: 1000 },
      { ingredientId: ajo.id, amount: 10 },
    ];
    const { pantry: next, changes } = applyCooking(pantry, r, ['a', 'b', 'c'], people);
    expect(next.find((p) => p.ingredientId === arroz.id)?.amount).toBe(695);
    expect(next.find((p) => p.ingredientId === ajo.id)?.amount).toBe(6.95);
    expect(changes).toEqual([
      { ingredientId: arroz.id, delta: -305 },
      { ingredientId: ajo.id, delta: -3.05 },
    ]);
    expect(pantry[0].amount).toBe(1000); // inmutable
  });

  it('nunca baja de 0 y solo informa de lo realmente descontado', () => {
    const pantry: PantryItem[] = [{ ingredientId: arroz.id, amount: 50 }];
    const { pantry: next, changes } = applyCooking(pantry, r, ['a', 'b', 'c'], people);
    expect(next).toEqual([{ ingredientId: arroz.id, amount: 0 }]);
    expect(changes).toEqual([{ ingredientId: arroz.id, delta: -50 }]);
  });

  it('lo que no está en la despensa no genera cambios', () => {
    const { pantry: next, changes } = applyCooking([], r, ['a'], people);
    expect(next).toEqual([]);
    expect(changes).toEqual([]);
  });
});

describe('markAsLeftovers', () => {
  it('marca como sobra lo que queda', () => {
    const next = markAsLeftovers([
      { ingredientId: 'x', amount: 5 },
      { ingredientId: 'y', amount: 0 },
    ]);
    expect(next[0].isLeftover).toBe(true);
    expect(next[1].isLeftover).toBeUndefined();
  });
});
