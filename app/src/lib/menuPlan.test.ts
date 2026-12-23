import { expect, it, vi } from 'vitest';

import { weekSlots } from './menuPlan';

// Solo se prueba la lógica pura: se evitan los módulos nativos y de red.
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));
vi.mock('@/lib/data', async () => import('./data/dates'));

it('weekSlots: 14 comidas y cenas, y desayuno solo sábado y domingo', () => {
  const slots = weekSlots('2026-11-30', [{ id: 'p1', portionFactor: 1, allergens: [], dislikedIngredientIds: [] }]);
  expect(slots.filter((s) => s.slot !== 'desayuno')).toHaveLength(14);
  expect(slots.filter((s) => s.slot === 'desayuno').map((s) => s.date)).toEqual(['2026-12-05', '2026-12-06']);
});
