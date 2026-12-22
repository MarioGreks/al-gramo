import { beforeEach, describe, expect, it, vi } from 'vitest';

import { setAttendance } from './menus';

type Row = { person_id: string; eats_alt: boolean };

const db = vi.hoisted(() => ({ before: [] as { person_id: string; eats_alt: boolean }[], saved: [] as unknown[], kept: '', altCleared: false }));

vi.mock('./shoppingSync', () => ({ syncShoppingList: vi.fn(), syncShoppingListOfMeal: vi.fn() }));
vi.mock('@/lib/supabase', () => {
  const ok = Promise.resolve({ error: null });
  return {
    supabase: {
      from: (table: string) => ({
        select: () => ({ eq: () => Promise.resolve({ data: db.before, error: null }) }),
        upsert: (rows: unknown[]) => {
          db.saved = rows;
          return ok;
        },
        delete: () => ({
          eq: () => ({
            not: (_column: string, _op: string, ids: string) => {
              db.kept = ids;
              return ok;
            },
          }),
        }),
        update: (patch: { alt_recipe_id?: null }) => {
          db.altCleared = table === 'menu_meals' && patch.alt_recipe_id === null;
          return { eq: () => ok };
        },
      }),
    },
  };
});

const saved = () => (db.saved as Row[]).map((r) => [r.person_id, r.eats_alt]);

describe('setAttendance', () => {
  beforeEach(() => {
    db.before = [
      { person_id: 'ana', eats_alt: false },
      { person_id: 'luis', eats_alt: true },
    ];
    db.altCleared = false;
  });

  it('quien sigue conserva su plato y se borra solo a quien se quita', async () => {
    await setAttendance('m1', ['luis']);
    expect(saved()).toEqual([['luis', true]]);
    expect(db.kept).toBe('(luis)');
    expect(db.altCleared).toBe(false);
  });

  it('un alérgico que vuelve puede ir directo a la alternativa', async () => {
    db.before = [{ person_id: 'ana', eats_alt: false }];
    await setAttendance('m1', ['ana', 'luis'], ['luis']);
    expect(saved()).toEqual([['ana', false], ['luis', true]]);
    expect(db.altCleared).toBe(false);
  });

  it('si ya nadie come la alternativa, se quita', async () => {
    await setAttendance('m1', ['ana']);
    expect(db.altCleared).toBe(true);
  });
});
