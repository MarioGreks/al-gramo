import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { requireSupabaseEnv, syncProducts } from '../src/sync.js';
import type { MappedProduct } from '../src/types.js';

/** Cliente falso: devuelve los productos activos dados y apunta qué se desactiva. */
function fakeClient(activeIds: string[]) {
  const deactivated: string[] = [];
  const client = {
    from(table: string) {
      const data =
        table === 'supermarkets' ? { id: 'sm' } : table === 'products' ? activeIds.map((id) => ({ external_id: id })) : [];
      const query = {
        select: () => query,
        eq: () => query,
        order: () => query,
        update: () => query,
        upsert: () => Object.assign(Promise.resolve({ error: null }), { select: () => query }),
        single: () => Promise.resolve({ data, error: null }),
        range: () => Promise.resolve({ data, error: null }),
        in: (_column: string, ids: string[]) => {
          deactivated.push(...ids);
          return Promise.resolve({ error: null });
        },
      };
      return query;
    },
  } as unknown as SupabaseClient;
  return { client, deactivated };
}

const mercadona = { slug: 'mercadona', name: 'Mercadona' };
const read = (...ids: string[]) => ids.map((externalId) => ({ externalId, ingredientSlug: null }) as MappedProduct);

describe('syncProducts: desactivación', () => {
  it('con lectura completa desactiva solo lo que falta', async () => {
    const { client, deactivated } = fakeClient(['1', '2', '3']);
    const result = await syncProducts(mercadona, read('1', '2'), client);
    expect(deactivated).toEqual(['3']);
    expect(result).toMatchObject({ upserted: 2, deactivated: 1, deactivationSkipped: undefined });
  });
  it('con lectura incompleta sube pero no desactiva nada', async () => {
    const { client, deactivated } = fakeClient(['1', '2', '3']);
    const result = await syncProducts(mercadona, read('1', '2'), client, undefined, true);
    expect(deactivated).toEqual([]);
    expect(result).toMatchObject({ upserted: 2, deactivated: 0 });
    expect(result.deactivationSkipped).toMatch(/incompleta/);
  });
  it('si falta más de la mitad no desactiva nada', async () => {
    const { client, deactivated } = fakeClient(['1', '2', '3']);
    const result = await syncProducts(mercadona, read('1'), client);
    expect(deactivated).toEqual([]);
    expect(result.deactivationSkipped).toMatch(/más de la mitad/);
  });
});

describe('requireSupabaseEnv', () => {
  it('falla con un mensaje claro en español si faltan variables', () => {
    expect(() => requireSupabaseEnv({})).toThrow(/Faltan variables de entorno: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY/);
    expect(() => requireSupabaseEnv({ SUPABASE_URL: 'https://x.supabase.co' })).toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
  });
  it('devuelve las credenciales si están', () => {
    expect(requireSupabaseEnv({ SUPABASE_URL: ' https://x.supabase.co ', SUPABASE_SERVICE_ROLE_KEY: 'k' })).toEqual({
      url: 'https://x.supabase.co',
      key: 'k',
    });
  });
});
