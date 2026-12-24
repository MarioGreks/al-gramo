import { beforeEach, expect, it, vi } from 'vitest';

import { getOrCreateMenu } from './menus';

const db = vi.hoisted(() => ({ previous: null as { supermarket_id: string | null } | null, saved: null as unknown }));

vi.mock('./shoppingSync', () => ({ syncShoppingList: vi.fn(), syncShoppingListOfMeal: vi.fn() }));
vi.mock('./household', () => ({ supermarketIdBySlug: async (slug: string) => `id-${slug}` }));
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      // Sin `lt` busca la semana pedida (no existe); con `lt`, la anterior.
      select: () => {
        let before = false;
        const query = {
          eq: () => query,
          lt: () => {
            before = true;
            return query;
          },
          order: () => query,
          limit: () => query,
          maybeSingle: async () => ({ data: before ? db.previous : null, error: null }),
        };
        return query;
      },
      upsert: (row: unknown) => {
        db.saved = row;
        return { select: () => ({ single: async () => ({ data: { id: 'nuevo' }, error: null }) }) };
      },
    }),
  },
}));

beforeEach(() => {
  db.previous = null;
});

it('una semana nueva hereda el súper de la anterior', async () => {
  db.previous = { supermarket_id: 'id-ahorramas' };
  await getOrCreateMenu('h', '2027-01-04');
  expect(db.saved).toMatchObject({ supermarket_id: 'id-ahorramas' });
});

it('la primera semana empieza en Mercadona', async () => {
  await getOrCreateMenu('h', '2027-01-04');
  expect(db.saved).toMatchObject({ supermarket_id: 'id-mercadona' });
});
