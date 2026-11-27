import { describe, expect, it } from 'vitest';

import { pluralizeName, unitAmountLabel } from './recipeAmounts';

describe('pluralizeName', () => {
  it('vocal +s, consonante +es', () => {
    expect(pluralizeName('huevo')).toBe('huevos');
    expect(pluralizeName('pimiento')).toBe('pimientos');
    expect(pluralizeName('cebolleta')).toBe('cebolletas');
    expect(pluralizeName('pan')).toBe('panes');
    expect(pluralizeName('limón')).toBe('limones');
    expect(pluralizeName('nuez')).toBe('nueces');
  });

  it('pluraliza solo la primera palabra', () => {
    expect(pluralizeName('diente de ajo')).toBe('dientes de ajo');
  });

  it('no toca lo que ya es plural', () => {
    expect(pluralizeName('huevos')).toBe('huevos');
  });
});

describe('unitAmountLabel', () => {
  it('medio y uno van en singular', () => {
    expect(unitAmountLabel(0.5, 'Limón')).toBe('½ limón');
    expect(unitAmountLabel(1, 'Diente de ajo')).toBe('1 diente de ajo');
  });

  it('dos o más van en plural', () => {
    expect(unitAmountLabel(2, 'Huevo')).toBe('2 huevos');
    expect(unitAmountLabel(3, 'Diente de ajo')).toBe('3 dientes de ajo');
    expect(unitAmountLabel(1.5, 'Limón')).toBe('1 ½ limones');
  });

  it('redondea a medios y nunca baja de ½', () => {
    expect(unitAmountLabel(0.1, 'Limón')).toBe('½ limón');
    expect(unitAmountLabel(2.2, 'Huevo')).toBe('2 huevos');
  });
});
