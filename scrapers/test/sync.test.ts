import { describe, expect, it } from 'vitest';
import { requireSupabaseEnv } from '../src/sync.js';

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
