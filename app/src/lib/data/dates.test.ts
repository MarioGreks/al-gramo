import { describe, expect, it } from 'vitest';

import { addDays, formatWeekRange, formatWeekRangeShort, weekDays, weekStart } from './dates';

describe('weekStart', () => {
  it('devuelve el lunes de cualquier día de la semana', () => {
    // Semana del lunes 1 al domingo 7 de diciembre de 2025.
    for (let day = 1; day <= 7; day++) {
      expect(weekStart(new Date(2025, 11, day, 23, 30))).toBe('2025-12-01');
    }
  });

  it('un lunes devuelve el mismo día y el domingo anterior pertenece a la semana previa', () => {
    expect(weekStart(new Date(2025, 11, 1, 0, 0))).toBe('2025-12-01');
    expect(weekStart(new Date(2025, 10, 30, 12, 0))).toBe('2025-11-24');
  });

  it('cruza fin de mes y de año', () => {
    expect(weekStart(new Date(2026, 0, 1))).toBe('2025-12-29'); // jueves
    expect(weekStart(new Date(2026, 2, 1))).toBe('2026-02-23'); // domingo
  });
});

describe('addDays y weekDays', () => {
  it('suma días cruzando meses y años', () => {
    expect(addDays('2025-12-29', 7)).toBe('2026-01-05');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('devuelve 7 fechas consecutivas de lunes a domingo', () => {
    expect(weekDays('2025-12-29')).toEqual([
      '2025-12-29',
      '2025-12-30',
      '2025-12-31',
      '2026-01-01',
      '2026-01-02',
      '2026-01-03',
      '2026-01-04',
    ]);
  });

  it('no se rompe con el cambio de hora de marzo', () => {
    expect(weekDays('2026-03-23')[6]).toBe('2026-03-29');
    expect(weekDays('2026-03-23')).toHaveLength(7);
  });
});

describe('formatWeekRange', () => {
  it('semana dentro de un mismo mes', () => {
    expect(formatWeekRange('2025-12-01')).toBe('Semana del 1 al 7 de diciembre');
  });

  it('semana que cruza de mes y de año', () => {
    expect(formatWeekRange('2025-12-29')).toBe('Semana del 29 de diciembre al 4 de enero');
  });

  it('semana que cruza de mes en el mismo año', () => {
    expect(formatWeekRange('2026-03-30')).toBe('Semana del 30 de marzo al 5 de abril');
  });
});

describe('formatWeekRangeShort', () => {
  it('mismo mes', () => {
    expect(formatWeekRangeShort('2025-11-24')).toBe('24 – 30 nov');
    expect(formatWeekRangeShort('2025-12-01')).toBe('1 – 7 dic');
  });

  it('cruza de mes o de año', () => {
    expect(formatWeekRangeShort('2026-03-30')).toBe('30 mar – 5 abr');
    expect(formatWeekRangeShort('2025-12-29')).toBe('29 dic – 4 ene');
  });
});
