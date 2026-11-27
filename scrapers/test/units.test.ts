import { describe, expect, it } from 'vitest';
import { computeUnitPrice, parseNumber, parsePackText, toBaseUnit } from '../src/normalize/units.js';

describe('toBaseUnit', () => {
  it('convierte kg a g y l a ml', () => {
    expect(toBaseUnit(1.5, 'kg')).toEqual({ amount: 1500, unit: 'g' });
    expect(toBaseUnit(0.25, 'kg')).toEqual({ amount: 250, unit: 'g' });
    expect(toBaseUnit(5, 'l')).toEqual({ amount: 5000, unit: 'ml' });
    expect(toBaseUnit(0.2, 'L')).toEqual({ amount: 200, unit: 'ml' });
  });
  it('convierte cl y dl', () => {
    expect(toBaseUnit(33, 'cl')).toEqual({ amount: 330, unit: 'ml' });
    expect(toBaseUnit(2, 'dl')).toEqual({ amount: 200, unit: 'ml' });
  });
  it('mantiene g, ml y unidades', () => {
    expect(toBaseUnit(400, 'g')).toEqual({ amount: 400, unit: 'g' });
    expect(toBaseUnit(750, 'ml')).toEqual({ amount: 750, unit: 'ml' });
    expect(toBaseUnit(12, 'ud')).toEqual({ amount: 12, unit: 'ud' });
    expect(toBaseUnit(6, 'ud.')).toEqual({ amount: 6, unit: 'ud' });
  });
  it('evita ruido de coma flotante', () => {
    expect(toBaseUnit(0.3, 'kg')?.amount).toBe(300);
    expect(toBaseUnit(1.2, 'l')?.amount).toBe(1200);
  });
  it('rechaza formatos o valores no válidos', () => {
    expect(toBaseUnit(1, 'docena')).toBeNull();
    expect(toBaseUnit(0, 'kg')).toBeNull();
    expect(toBaseUnit(-2, 'g')).toBeNull();
    expect(toBaseUnit(Number.NaN, 'g')).toBeNull();
  });
});

describe('parseNumber', () => {
  it('admite coma y punto decimal', () => {
    expect(parseNumber('1,25')).toBe(1.25);
    expect(parseNumber(' 16.75 ')).toBe(16.75);
    expect(parseNumber('')).toBe(0);
  });
});

describe('parsePackText', () => {
  it('lee tamaños simples', () => {
    expect(parsePackText('Atún claro 80 g')).toEqual({ amount: 80, unit: 'g' });
    expect(parsePackText('Refresco 33 cl')).toEqual({ amount: 330, unit: 'ml' });
    expect(parsePackText('Aceite 0,75 l')).toEqual({ amount: 750, unit: 'ml' });
  });
  it('multiplica los packs N x M', () => {
    expect(parsePackText('Pack 6 x 1 L')).toEqual({ amount: 6000, unit: 'ml' });
    expect(parsePackText('Yogures 4x125g')).toEqual({ amount: 500, unit: 'g' });
    expect(parsePackText('Cerveza 6 x 33 cl')).toEqual({ amount: 1980, unit: 'ml' });
    expect(parsePackText('Latas 3×0,5 kg')).toEqual({ amount: 1500, unit: 'g' });
  });
  it('no confunde palabras con unidades', () => {
    expect(parsePackText('Lentejas pardinas Hacendado')).toBeNull();
    expect(parsePackText('Galletas 3 lonchas')).toBeNull();
  });
});

describe('computeUnitPrice', () => {
  it('da EUR/kg para gramos y EUR/l para mililitros', () => {
    expect(computeUnitPrice(1.8, 250, 'g')).toBe(7.2);
    expect(computeUnitPrice(16.75, 5000, 'ml')).toBe(3.35);
  });
  it('da EUR/ud para unidades', () => {
    expect(computeUnitPrice(5.25, 24, 'ud')).toBe(0.22);
  });
  it('devuelve NaN si no es calculable', () => {
    expect(computeUnitPrice(1, 0, 'g')).toBeNaN();
    expect(computeUnitPrice(-1, 100, 'g')).toBeNaN();
  });
});
