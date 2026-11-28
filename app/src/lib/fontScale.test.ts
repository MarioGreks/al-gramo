import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (k: string) => store.get(k) ?? null,
    setItemSync: (k: string, v: string) => void store.set(k, v),
  },
}));

async function load() {
  vi.resetModules();
  return import('./fontScale');
}

describe('fontScale', () => {
  beforeEach(() => store.clear());

  it('por defecto la escala es 1 y fs no cambia nada', async () => {
    const m = await load();
    expect(m.getFontScale()).toBe(1);
    expect(m.fs(18)).toBe(18);
    expect(m.fsm(56)).toBe(56);
  });

  it('lee el nivel guardado al cargar y redondea', async () => {
    store.set('fontScaleLevel', 'xlarge');
    const m = await load();
    expect(m.getFontScale()).toBe(1.3);
    expect(m.fs(18)).toBe(23);
    expect(m.fsm(56)).toBe(64); // 56 * 1.15 = 64,4
  });

  it('nivel grande = 1.15', async () => {
    store.set('fontScaleLevel', 'large');
    const m = await load();
    expect(m.fs(20)).toBe(23);
  });

  it('ignora valores guardados no válidos', async () => {
    store.set('fontScaleLevel', 'enorme');
    const m = await load();
    expect(m.getFontScaleLevel()).toBe('normal');
    expect(m.getFontScale()).toBe(1);
  });

  it('setFontScale guarda solo niveles válidos', async () => {
    const m = await load();
    m.setFontScale('large');
    expect(store.get('fontScaleLevel')).toBe('large');
    m.setFontScale('raro' as never);
    expect(store.get('fontScaleLevel')).toBe('large');
  });

  it('valida niveles y factores', async () => {
    const m = await load();
    expect(m.isFontScaleLevel('normal')).toBe(true);
    expect(m.isFontScaleLevel('x')).toBe(false);
    expect(m.scaleForLevel('xlarge')).toBe(1.3);
    expect(m.scaleForLevel('x')).toBe(1);
  });
});
