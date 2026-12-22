import { describe, expect, it } from 'vitest';
import {
  createMercadonaConnector,
  extractBrand,
  normalizeMercadonaProduct,
  type MercadonaCategory,
} from '../src/connectors/mercadona.js';
import type { PoliteClient } from '../src/http.js';
import type { FetchStats, NormalizedProduct } from '../src/types.js';
import { findFixture, fixtureProducts, readFixture } from './helpers.js';

function normalize(prefix: string): NormalizedProduct {
  const { product, categoryPath } = findFixture(prefix);
  const result = normalizeMercadonaProduct(product, categoryPath);
  if (!result.ok) throw new Error(`No normalizó ${prefix}: ${result.reason}`);
  return result.product;
}

describe('normalización de Mercadona con respuestas reales', () => {
  it('producto por peso (kg -> g)', () => {
    const p = normalize('Crema de vinagre balsámico');
    expect(p.packageUnit).toBe('g');
    expect(p.packageAmount).toBe(250);
    expect(p.price).toBe(1.8);
    expect(p.unitPrice).toBe(7.2);
    expect(p.brand).toBe('Hacendado');
    expect(p.imageUrl).toMatch(/^https:\/\//);
  });

  it('producto por volumen (l -> ml)', () => {
    const p = normalize('Aceite de oliva 0,4');
    expect(p.packageUnit).toBe('ml');
    expect(p.packageAmount).toBeGreaterThanOrEqual(1000);
    expect(p.unitPrice).toBeCloseTo((p.price / p.packageAmount) * 1000, 2);
  });

  it('producto por unidades (huevos)', () => {
    const p = normalize('Huevos grandes L');
    expect(p.packageUnit).toBe('ud');
    expect(p.packageAmount).toBe(12);
    expect(p.unitPrice).toBeCloseTo(p.price / 12, 2);
  });

  it('pack de varias unidades (6 briks de 1 l)', () => {
    const p = normalize('Leche semidesnatada Hacendado');
    expect(p.packageUnit).toBe('ml');
    expect(p.packageAmount % 1000).toBe(0);
    expect(p.packageAmount).toBeGreaterThanOrEqual(6000);
    expect(p.unitPrice).toBeCloseTo((p.price / p.packageAmount) * 1000, 2);
  });

  it('pack de fideos instantáneos (total en kg)', () => {
    const p = normalize('Noodles orientales');
    expect(p.packageUnit).toBe('g');
    expect(p.packageAmount).toBe(220);
    expect(p.unitPrice).toBeCloseTo(7.73, 1);
  });

  it('fruta de peso aproximado', () => {
    const p = normalize('Plátano de Canarias');
    expect(p.packageUnit).toBe('g');
    expect(p.packageAmount).toBe(160);
    expect(p.price).toBe(0.51);
    expect(p.unitPrice).toBeCloseTo(3.19, 1);
  });

  it('producto con peso escurrido y sin unit_size', () => {
    const p = normalize('Langostino crudo');
    expect(p.packageUnit).toBe('g');
    expect(p.packageAmount).toBe(600);
    expect(p.unitPrice).toBeCloseTo(9.17, 1);
  });

  it('la ruta de categorías incluye categoría, subcategoría y grupo', () => {
    const p = normalize('Huevos grandes L');
    expect(p.categoryPath).toBe('Huevos, leche y mantequilla > Huevos > Huevos');
  });

  it('todos los fixtures se normalizan con precio por unidad coherente con bulk_price', () => {
    for (const { product, categoryPath } of fixtureProducts()) {
      const r = normalizeMercadonaProduct(product, categoryPath);
      expect(r.ok, product.display_name).toBe(true);
      if (!r.ok) continue;
      // bulk_price de Mercadona es EUR/kg, EUR/l o EUR/ud
      const bulk = Number(product.price_instructions?.bulk_price);
      expect(Math.abs(r.product.unitPrice - bulk) / bulk, product.display_name).toBeLessThan(0.02);
    }
  });

  it('descarta productos sin precio o sin tamaño', () => {
    const base = { id: '1', display_name: 'Cosa rara' };
    expect(normalizeMercadonaProduct(base, 'x').ok).toBe(false);
    const sinPrecio = { ...base, price_instructions: { unit_size: 1, size_format: 'kg', unit_price: '0' } };
    expect(normalizeMercadonaProduct(sinPrecio, 'x')).toEqual({ ok: false, reason: 'precio no válido' });
    const sinTamano = { ...base, price_instructions: { unit_price: '2.50' } };
    expect(normalizeMercadonaProduct(sinTamano, 'x').ok).toBe(false);
  });

  it('usa el texto como respaldo si falta unit_size', () => {
    const p = { id: '2', display_name: 'Pack 4 x 125 g', price_instructions: { unit_price: '2.00' } };
    const r = normalizeMercadonaProduct(p, 'x');
    expect(r.ok && r.product.packageAmount).toBe(500);
  });

  it('reconoce marcas conocidas', () => {
    expect(extractBrand('Leche entera Hacendado')).toBe('Hacendado');
    expect(extractBrand('Leche entera Asturiana')).toBeNull();
  });
});

describe('conector con cliente simulado', () => {
  const calls: string[] = [];
  const fake = {
    async getJson<T>(url: string): Promise<T> {
      calls.push(url);
      if (url.includes('/categories/?')) return readFixture('mercadona-categorias.json') as T;
      const id = /categories\/(\d+)\//.exec(url)![1];
      return readFixture<MercadonaCategory>(`mercadona-subcategoria-${id}.json`) as T;
    },
  } as unknown as PoliteClient;

  async function collect(limit?: number) {
    calls.length = 0;
    const stats: FetchStats = { read: 0, discarded: [], failedCategories: [] };
    const out: NormalizedProduct[] = [];
    const connector = createMercadonaConnector({ warehouse: 'tst1', client: fake });
    for await (const p of connector.fetchProducts({ limitCategories: limit, stats })) out.push(p);
    return { out, stats };
  }

  it('recorre categorías, usa el almacén y se salta las no alimentarias', async () => {
    const { out, stats } = await collect();
    expect(stats.read).toBe(out.length + stats.discarded.length);
    expect(out.length).toBeGreaterThan(20);
    expect(calls.every((u) => u.includes('wh=tst1'))).toBe(true);
    expect(calls.some((u) => u.includes('/categories/226/'))).toBe(false);
  });

  it('respeta limitCategories', async () => {
    await collect(1);
    expect(calls).toHaveLength(2); // árbol + 1 subcategoría
  });

  it('apunta la subcategoría que falla y sigue con las demás', async () => {
    const flaky = {
      getJson: (url: string) =>
        url.includes('/categories/112/') ? Promise.reject(new Error('HTTP 500')) : fake.getJson(url),
    } as unknown as PoliteClient;
    const stats: FetchStats = { read: 0, discarded: [], failedCategories: [] };
    const out: NormalizedProduct[] = [];
    for await (const p of createMercadonaConnector({ client: flaky }).fetchProducts({ stats })) out.push(p);
    const { out: all } = await collect();
    expect(stats.failedCategories).toHaveLength(1);
    expect(out.length).toBeGreaterThan(0);
    expect(out.length).toBeLessThan(all.length);
  });

  it('no repite productos con el mismo id', async () => {
    const { out } = await collect();
    expect(new Set(out.map((p) => p.externalId)).size).toBe(out.length);
  });
});
