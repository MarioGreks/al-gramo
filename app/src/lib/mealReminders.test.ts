import { describe, expect, it, vi } from 'vitest';

import type { MenuMealInfo } from '@/lib/data';

import { buildMealReminders } from './mealReminders';

// Solo se prueba la lógica pura: se evitan los módulos nativos y de red.
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));
vi.mock('expo-notifications', () => ({}));
vi.mock('@/lib/data', () => ({}));
vi.mock('@/lib/reminder', () => ({ CHANNEL_ID: 'recordatorios', ensurePermission: async () => true }));

const meal = (over: Partial<MenuMealInfo>): MenuMealInfo => ({
  id: 'm1',
  date: '2026-12-02',
  slot: 'comida',
  recipeId: 'r1',
  cookedAt: null,
  attendeeIds: [],
  sideRecipeId: null,
  altRecipeId: null,
  altAttendeeIds: [],
  ...over,
});
const titles = new Map([['r1', 'Lentejas'], ['r2', 'Arroz'], ['r3', 'Tortilla']]);
const names = new Map([['p1', 'Ana'], ['p2', 'Leo']]);
const now = new Date(2026, 11, 1, 10, 0);

describe('buildMealReminders', () => {
  it('comida: un solo aviso a las 12:00 en hora local', () => {
    const r = buildMealReminders([meal({})], titles, names, now);
    expect(r).toHaveLength(1);
    const [que] = r;
    expect(que.date).toEqual(new Date(2026, 11, 2, 12, 0));
    expect(que.identifier).toBe('comida-que-m1');
    expect(que.title).toBe('Hoy comemos: Lentejas');
    expect(que.body).toBe('¡Que aproveche!');
    expect(que.route).toBe('/receta/m1');
  });

  it('cena: 20:00, con guarnición y alternativa', () => {
    const [que] = buildMealReminders(
      [meal({ slot: 'cena', sideRecipeId: 'r2', altRecipeId: 'r3', altAttendeeIds: ['p1', 'p2'] })],
      titles,
      names,
      now,
    );
    expect(que.title).toBe('Hoy cenamos: Lentejas');
    expect(que.body).toBe('Con Arroz. Para Ana y Leo: Tortilla.');
    expect(que.date).toEqual(new Date(2026, 11, 2, 20, 0));
  });

  it('desayuno: 9:00', () => {
    const [que] = buildMealReminders([meal({ slot: 'desayuno', date: '2026-12-05' })], titles, names, now);
    expect(que.title).toBe('Hoy desayunamos: Lentejas');
    expect(que.date).toEqual(new Date(2026, 11, 5, 9, 0));
  });

  it('salta las horas pasadas', () => {
    const r = buildMealReminders(
      [meal({ date: '2026-12-01' }), meal({ id: 'm2', slot: 'cena', date: '2026-12-01' })],
      titles,
      names,
      new Date(2026, 11, 1, 13, 0),
    );
    expect(r.map((x) => x.identifier)).toEqual(['comida-que-m2']);
  });

  it('solo los próximos 7 días', () => {
    const r = buildMealReminders([meal({ date: '2026-12-07' }), meal({ id: 'm3', date: '2026-12-08' })], titles, names, now);
    expect(r.map((x) => x.identifier)).toEqual(['comida-que-m1']);
  });
});
