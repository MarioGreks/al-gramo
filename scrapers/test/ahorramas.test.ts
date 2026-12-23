import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  createAhorramasConnector,
  normalizeAhorramasProduct,
  parseAhorramasPage,
  resolveAmount,
  type AhorramasProduct,
} from '../src/connectors/ahorramas.js';
import type { FetchStats } from '../src/types.js';

const html = readFileSync(new URL('./fixtures/ahorramas.html', import.meta.url), 'utf8');
const product = (over: Partial<AhorramasProduct>): AhorramasProduct => ({
  id: '1', name: 'Producto', brand: '', price: 1, reference: '', pieceKg: null, available: true, imageUrl: null, ...over,
});

describe('parseAhorramasPage', () => {
  const { products, total } = parseAhorramasPage(html);
  it('lee los productos y el total de la sección', () => {
    expect(products.map((p) => p.id)).toEqual(['23414', '69384', '52842', '87330']);
    expect(total).toBe(22);
  });
  it('usa el precio de hoy, no el tachado', () => {
    expect(products[3]).toMatchObject({ name: 'Aceite de oliva virgen extra Coosur 5l', brand: 'COOSUR', price: 19.95, reference: '3,99€/LITRO' });
    expect(products[3]!.imageUrl).toMatch(/^https:.*\.jpg$/);
  });
  it('al peso, guarda los kilos de una pieza', () => {
    expect(products[2]).toMatchObject({ name: 'Mandarina Fontestad', price: 0.6, pieceKg: 0.2 });
    expect(products[0]!.pieceKg).toBeNull();
  });
});

describe('resolveAmount', () => {
  it.each([
    ['pieza al peso', { price: 0.6, reference: '2,99€/Kg', pieceKg: 0.2 }, 200, 'g'],
    ['al corte: los gramos que se cobran, no la pieza', { price: 1, reference: '19,96€/Kg', pieceKg: 3.2 }, 50, 'g'],
    ['al peso sin referencia', { price: 0.6, pieceKg: 0.2 }, 200, 'g'],
    ['tamaño del nombre', { name: 'Arroz 1kg', price: 1.15, reference: '1,15€/KILO' }, 1000, 'g'],
    ['pack sin tamaño en el nombre', { name: 'Arroz pack 2', price: 1.2, reference: '4,80€/KILO' }, 250, 'g'],
    ['pack con el tamaño de una sola unidad', { name: 'Leche pack 6 1l', price: 6, reference: '1,00€/LITRO' }, 6000, 'ml'],
    ['huevos por docena', { name: 'Huevos 8 unidades', price: 3.95, reference: '5,93€/DOCENA' }, 8, 'ud'],
    ['precio de referencia con miles', { name: 'Azafrán', price: 6, reference: '6.000,00€/KILO' }, 1, 'g'],
    ['azafrán: menos de un gramo', { name: 'Azafrán', price: 4.29, reference: '1,072,50€/100GR.' }, 0.4, 'g'],
    ['conserva: peso neto del nombre', { name: 'Garbanzos 570g', price: 0.8, reference: '2,00€/KG.PESOESC' }, 570, 'g'],
    ['pack de conservas: peso escurrido', { name: 'Atún 80g pack 3', price: 3, reference: '17,86€/KG.PESOESC' }, 168, 'g'],
    ['sin referencia', { name: 'Harina 500 g' }, 500, 'g'],
  ] as [string, Partial<AhorramasProduct>, number, string][])('%s', (_name, over, amount, unit) => {
    expect(resolveAmount(product(over))).toEqual({ amount, unit });
  });
});

describe('normalizeAhorramasProduct', () => {
  it('descarta lo que no se puede comprar o medir', () => {
    expect(normalizeAhorramasProduct(product({ available: false }), 'x').ok).toBe(false);
    expect(normalizeAhorramasProduct(product({ price: NaN }), 'x').ok).toBe(false);
    expect(normalizeAhorramasProduct(product({ name: 'Anchoa P3' }), 'x').ok).toBe(false);
  });
});

describe('fetchProducts', () => {
  const read = async (getText: (url: string) => Promise<string>) => {
    const stats: FetchStats = { read: 0, discarded: [], failedCategories: [] };
    const ids: string[] = [];
    for await (const p of createAhorramasConnector({ client: { getText } }).fetchProducts({ limitCategories: 1, stats })) ids.push(p.externalId);
    return { stats, ids };
  };
  it('pide páginas hasta el total y no repite productos', async () => {
    const urls: string[] = [];
    const { ids, stats } = await read(async (url) => (urls.push(url), html.replace('(22 ', '(150 ')));
    expect(urls.map((u) => new URL(u).searchParams.get('start'))).toEqual(['0', '100']);
    expect(ids).toHaveLength(4);
    expect(stats.failedCategories).toEqual([]);
  });
  it('una página sin productos o bloqueada cuenta como fallida', async () => {
    expect((await read(async () => '<html></html>')).stats.failedCategories).toHaveLength(1);
    expect((await read(async () => { throw new Error('HTTP 403'); })).stats.failedCategories).toHaveLength(1);
  });
});
