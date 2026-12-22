import { expect, it } from 'vitest';

import { monthStart, totalSpent, weeksOfMonth } from './spending';

it('cambia de mes cruzando el año', () => {
  expect(monthStart('2026-12-28')).toBe('2026-12-01');
  expect(monthStart('2026-12-28', 1)).toBe('2027-01-01');
  expect(monthStart('2027-01-31', -1)).toBe('2026-12-01');
});

it('cada semana sale en un solo mes, el de su lunes', () => {
  expect(weeksOfMonth('2026-12-01')).toEqual(['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']);
  expect(weeksOfMonth('2027-01-01')).toEqual(['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25']);
  // El mes empieza en lunes.
  expect(weeksOfMonth('2027-02-01')[0]).toBe('2027-02-01');
  expect(weeksOfMonth('2027-03-01')).toHaveLength(5);
});

it('suma el mes o una semana sin arrastrar decimales', () => {
  const receipts = [
    { weekStart: '2026-12-07', total: 0.1 },
    { weekStart: '2026-12-07', total: 0.2 },
    { weekStart: '2026-12-14', total: 10 },
  ];
  expect(totalSpent(receipts)).toBe(10.3);
  expect(totalSpent(receipts, '2026-12-07')).toBe(0.3);
  expect(totalSpent(receipts, '2026-12-21')).toBe(0);
});
