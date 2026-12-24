import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import {
  AI_BATCH_SIZE,
  AI_MAX_BATCHES,
  classifyProducts,
  compatibleUnits,
  validateAnswers,
  type AiIngredient,
} from '../src/classify.js';
import { buildReport } from '../src/report.js';
import type { MappedProduct } from '../src/types.js';

const arroz: AiIngredient = { id: 'i-arroz', slug: 'arroz', name: 'Arroz', unit: 'g', grams_per_unit: null };
const huevo: AiIngredient = { id: 'i-huevo', slug: 'huevo', name: 'Huevo', unit: 'ud', grams_per_unit: 60 };
const bySlug = new Map([arroz, huevo].map((i) => [i.slug, i]));

const product = (externalId: string, over: Partial<MappedProduct> = {}) =>
  ({ externalId, name: `Producto ${externalId}`, categoryPath: 'x', packageUnit: 'g', ingredientSlug: null, ...over }) as MappedProduct;

type Row = { external_id: string; name: string; ingredient_id: string | null };
type Asked = { products: { n: number }[] };

/** Cliente falso: tablas en memoria y la función responde con `answer`. */
function fakeClient(cache: Row[], answer: (body: Asked) => { data?: unknown; error?: unknown }) {
  const saved: Row[] = [];
  const calls: Asked[] = [];
  const client = {
    from(table: string) {
      const query = {
        select: () => query,
        eq: () => query,
        order: () => query,
        range: () => Promise.resolve({ data: table === 'ingredients' ? [arroz, huevo] : cache, error: null }),
        upsert: (rows: Row[]) => {
          saved.push(...rows);
          return Promise.resolve({ error: null });
        },
      };
      return query;
    },
    functions: {
      invoke: (_name: string, { body }: { body: Asked }) => {
        calls.push(body);
        return Promise.resolve({ data: null, error: null, ...answer(body) });
      },
    },
  } as unknown as SupabaseClient;
  return { client, saved, calls };
}

const all = (slug: string, confidence = 0.95) => (body: Asked) => ({
  data: { items: body.products.map(({ n }) => ({ n, slug, confidence })) },
});

describe('compatibleUnits', () => {
  it('admite g y ml entre sí; con ud exige saber cuánto pesa', () => {
    expect(compatibleUnits('ml', arroz)).toBe(true);
    expect(compatibleUnits('ud', arroz)).toBe(false);
    expect(compatibleUnits('g', huevo)).toBe(true);
    expect(compatibleUnits('g', { unit: 'ud', grams_per_unit: null })).toBe(false);
  });
});

describe('validateAnswers', () => {
  const batch = [product('a'), product('b'), product('c'), product('d', { packageUnit: 'ud' }), product('e')];
  it('solo acepta slugs existentes, confianza alta y unidades compatibles', () => {
    const out = validateAnswers(
      batch,
      [
        { n: 0, slug: 'arroz', confidence: 0.95 },
        { n: 1, slug: 'arroz', confidence: 0.8 },
        { n: 2, slug: 'inventado', confidence: 1 },
        { n: 3, slug: 'arroz', confidence: 1 },
        { n: 99, slug: 'arroz', confidence: 1 },
        null,
      ],
      bySlug,
    );
    expect([...out.values()]).toEqual([arroz, null, null, null]);
    expect(out.has(batch[4]!)).toBe(false); // sin contestar: se volverá a preguntar
  });
  it('una respuesta que no es una lista no clasifica nada', () => {
    expect(validateAnswers(batch, { n: 0 }, bySlug).size).toBe(0);
  });
});

describe('classifyProducts', () => {
  it('usa lo guardado, pregunta solo lo nuevo o renombrado y guarda también «ninguno»', async () => {
    const products = [product('1'), product('2'), product('3'), product('4', { ingredientSlug: 'huevo' })];
    const { client, saved, calls } = fakeClient(
      [
        { external_id: '1', name: 'Producto 1', ingredient_id: 'i-arroz' },
        { external_id: '2', name: 'Producto 2', ingredient_id: null },
        { external_id: '3', name: 'Nombre antiguo', ingredient_id: 'i-arroz' },
      ],
      all('ninguno'),
    );
    const result = await classifyProducts(client, 'mercadona', products, undefined, 0);
    expect(products.map((p) => p.ingredientSlug)).toEqual(['arroz', null, null, 'huevo']);
    expect(calls).toHaveLength(1);
    expect(saved).toMatchObject([{ supermarket: 'mercadona', external_id: '3', ingredient_id: null }]);
    expect(result).toEqual({ before: 3, after: 2, asked: 1, pending: 0 });
  });

  it('respeta el tope diario', async () => {
    const products = Array.from({ length: AI_BATCH_SIZE * AI_MAX_BATCHES + 7 }, (_, i) => product(String(i)));
    const { client, calls } = fakeClient([], all('arroz'));
    const result = await classifyProducts(client, 'mercadona', products, undefined, 0);
    expect(calls).toHaveLength(AI_MAX_BATCHES);
    expect(result).toMatchObject({ asked: AI_BATCH_SIZE * AI_MAX_BATCHES, pending: 7, after: 7 });
  });

  it('si Gemini falla, deja los productos como estaban y avisa', async () => {
    const products = [product('1')];
    const { client, saved } = fakeClient([], () => ({ error: { message: 'caída', context: { status: 429 } } }));
    const result = await classifyProducts(client, 'mercadona', products, undefined, 0);
    expect(products[0]!.ingredientSlug).toBeNull();
    expect(saved).toEqual([]);
    expect(result).toMatchObject({ before: 1, after: 1, asked: 0, pending: 1 });
    expect(result.warning).toMatch(/429/);
  });

  it('reintenta si Gemini está saturado, pero no sin fin', async () => {
    const down = { error: { message: 'saturado', context: { status: 502 } } };
    let failures = 1;
    const once = fakeClient([], (body) => (failures-- > 0 ? down : all('arroz')(body)));
    expect(await classifyProducts(once.client, 'mercadona', [product('1')], undefined, 0)).toMatchObject({ asked: 1, after: 0 });
    const always = fakeClient([], () => down);
    expect((await classifyProducts(always.client, 'mercadona', [product('1')], undefined, 0)).warning).toMatch(/502/);
    expect(always.calls).toHaveLength(3);
  });

  it('si Supabase falla (sin migración), no lanza', async () => {
    const client = { from: () => { throw new Error('no existe la tabla'); } } as unknown as SupabaseClient;
    const result = await classifyProducts(client, 'mercadona', [product('1')], undefined, 0);
    expect(result).toMatchObject({ before: 1, after: 1, warning: 'no existe la tabla' });
  });
});

describe('informe', () => {
  it('muestra los productos sin ingrediente antes y después', () => {
    const report = buildReport({
      supermarket: 'mercadona',
      read: 1,
      products: [product('1')],
      discarded: [],
      recipeUsage: new Map(),
      ai: { before: 10, after: 7, asked: 5, pending: 2 },
    });
    expect(report).toContain('Sin ingrediente: 10 tras las reglas -> 7 tras Gemini');
  });
});
