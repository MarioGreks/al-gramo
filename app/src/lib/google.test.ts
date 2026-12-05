import { beforeEach, describe, expect, it, vi } from 'vitest';

import { mergePendingHouseholds } from './google';

const h = vi.hoisted(() => ({
  store: new Map<string, string>(),
  user: { id: 'google', is_anonymous: false },
  join: vi.fn(),
  leave: vi.fn(),
}));

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => h.store.get(k) ?? null,
    setItem: async (k: string, v: string) => void h.store.set(k, v),
    removeItem: async (k: string) => void h.store.delete(k),
  },
}));
vi.mock('expo-linking', () => ({}));
vi.mock('@/lib/supabase', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: { user: h.user } } }) }, rpc: h.join },
  clientWithToken: () => ({ rpc: h.leave }),
}));

const KEY = 'algramo.googleMerge';
const pending = (userId: string) =>
  JSON.stringify({ userId, token: 't', households: [{ id: 'h1', invite_code: 'ABC234' }] });

describe('mergePendingHouseholds', () => {
  beforeEach(() => {
    h.store.clear();
    h.user = { id: 'google', is_anonymous: false };
    h.join.mockReset().mockResolvedValue({ error: null });
    h.leave.mockReset().mockResolvedValue({ error: null });
  });

  it('se une con Google y quita al miembro anónimo', async () => {
    h.store.set(KEY, pending('anon'));
    await mergePendingHouseholds();
    expect(h.join).toHaveBeenCalledWith('join_household', { p_code: 'ABC234' });
    expect(h.leave).toHaveBeenCalledWith('leave_household', { hid: 'h1' });
    expect(h.store.has(KEY)).toBe(false);
  });

  it('si no puede unirse, no sale del hogar y lo guarda para reintentar', async () => {
    h.store.set(KEY, pending('anon'));
    h.join.mockResolvedValue({ error: new Error('sin red') });
    await expect(mergePendingHouseholds()).rejects.toThrow('sin red');
    expect(h.leave).not.toHaveBeenCalled();
    expect(h.store.has(KEY)).toBe(true);
  });

  it('nunca sale de los hogares del propio usuario', async () => {
    h.store.set(KEY, pending('google'));
    await mergePendingHouseholds();
    expect(h.leave).not.toHaveBeenCalled();
  });

  it('sigue pendiente mientras la sesión es anónima', async () => {
    h.user = { id: 'anon', is_anonymous: true };
    h.store.set(KEY, pending('anon'));
    await mergePendingHouseholds();
    expect(h.join).not.toHaveBeenCalled();
    expect(h.store.has(KEY)).toBe(true);
  });
});
