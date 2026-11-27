import { describe, expect, it } from 'vitest';

import { NO_PREFS, parseBudgetText, parseMenuPrefs, prefsChipLabels, samePrefs } from './menuPrefs';

describe('parseMenuPrefs', () => {
  it('lo que falta o es inválido queda sin límite', () => {
    expect(parseMenuPrefs({})).toEqual(NO_PREFS);
    expect(parseMenuPrefs(null)).toEqual(NO_PREFS);
    expect(parseMenuPrefs({ maxPrepWeekday: -3, maxPrepWeekend: 'x', weeklyBudget: 0 })).toEqual(NO_PREFS);
  });

  it('lee números válidos', () => {
    const p = parseMenuPrefs({ maxPrepWeekday: 40, maxPrepWeekend: null, weeklyBudget: 60.5 });
    expect(p).toEqual({ maxPrepWeekday: 40, maxPrepWeekend: null, weeklyBudget: 60.5 });
    expect(samePrefs(p, { ...p })).toBe(true);
    expect(samePrefs(p, NO_PREFS)).toBe(false);
  });
});

describe('parseBudgetText', () => {
  it('admite coma, vacío = sin límite y rechaza lo raro', () => {
    expect(parseBudgetText('60')).toBe(60);
    expect(parseBudgetText(' 45,5 ')).toBe(45.5);
    expect(parseBudgetText('')).toBeNull();
    expect(parseBudgetText('abc')).toBeUndefined();
    expect(parseBudgetText('0')).toBeUndefined();
    expect(parseBudgetText('1,234')).toBeUndefined();
  });
});

describe('prefsChipLabels', () => {
  it('resume tiempo y presupuesto', () => {
    expect(prefsChipLabels({ maxPrepWeekday: 40, maxPrepWeekend: null, weeklyBudget: 60 })).toEqual({
      weekday: '⏱ Entre semana: 40 min',
      weekend: '⏱ Finde: sin límite',
      budget: '€ Máx. 60 €',
    });
    expect(prefsChipLabels(NO_PREFS).budget).toBe('€ Sin límite');
  });
});
