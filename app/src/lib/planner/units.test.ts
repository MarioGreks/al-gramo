import { describe, expect, it } from 'vitest';
import { convertAmount, round2, toIngredientUnit } from './units';

describe('convertAmount', () => {
  it('devuelve lo mismo si la unidad no cambia', () => {
    expect(convertAmount(250, 'g', 'g', null)).toEqual({ value: 250, approximate: false });
  });

  it('convierte g ↔ ud con los gramos por unidad', () => {
    expect(convertAmount(3, 'ud', 'g', 60)).toEqual({ value: 180, approximate: false });
    expect(convertAmount(120, 'g', 'ud', 60)).toEqual({ value: 2, approximate: false });
  });

  it('g ↔ ud sin gramos por unidad es incompatible', () => {
    expect(convertAmount(3, 'ud', 'g', null)).toBeNull();
    expect(convertAmount(100, 'g', 'ud', null)).toBeNull();
  });

  it('ml ↔ g es 1:1 y aproximado', () => {
    expect(convertAmount(200, 'ml', 'g', null)).toEqual({ value: 200, approximate: true });
    expect(convertAmount(200, 'g', 'ml', null)).toEqual({ value: 200, approximate: true });
  });

  it('ml ↔ ud pasa por gramos y es aproximado; sin peso es incompatible', () => {
    expect(convertAmount(2, 'ud', 'ml', 50)).toEqual({ value: 100, approximate: true });
    expect(convertAmount(2, 'ud', 'ml', null)).toBeNull();
  });
});

describe('toIngredientUnit', () => {
  it('lleva un paquete en g a la unidad del ingrediente en ud', () => {
    const ajo = { unit: 'ud' as const, gramsPerUnit: 5 };
    expect(toIngredientUnit(100, 'g', ajo)?.value).toBe(20);
  });
});

describe('round2', () => {
  it('redondea a dos decimales', () => {
    expect(round2(0.1 + 0.2)).toBe(0.3);
    expect(round2(2.345678)).toBe(2.35);
  });
});
