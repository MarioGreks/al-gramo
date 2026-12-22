import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  createEroskiConnector,
  normalizeEroskiProduct,
  parseEroskiPage,
  SECTIONS,
  type EroskiProduct,
} from '../src/connectors/eroski.js';
import { matchIngredient } from '../src/mapping/index.js';
import type { FetchStats, NormalizedProduct } from '../src/types.js';

const page = (name: string) =>
  readFileSync(new URL(`./fixtures/eroski-${name}.html`, import.meta.url), 'utf8');

function normalize(file: string, prefix: string, category = 'x'): NormalizedProduct {
  const product = parseEroskiPage(page(file)).products.find((p) => p.name.startsWith(prefix));
  if (!product) throw new Error(`No hay producto de fixture que empiece por "${prefix}"`);
  const result = normalizeEroskiProduct(product, category);
  if (!result.ok) throw new Error(`No normalizó ${prefix}: ${result.reason}`);
  return result.product;
}

const item = (name: string, price: number, reference = ''): EroskiProduct => ({ id: '1', name, brand: '', price, reference });
const amount = (p: EroskiProduct) => {
  const r = normalizeEroskiProduct(p, 'x');
  return r.ok ? [r.product.packageAmount, r.product.packageUnit] : r.reason;
};

describe('normalización de Eroski con páginas reales', () => {
  it('lee nombre, marca, precio y envase', () => {
    const p = normalize('verduras', 'Patata EUSKAL BASERRI');
    expect(p).toMatchObject({ brand: 'EUSKAL BASERRI', packageAmount: 5000, packageUnit: 'g', price: 4.99, unitPrice: 1 });
    expect(p.imageUrl).toBe(`https://supermercado.eroski.es/images/${p.externalId}.jpg`);
  });

  it('huevos por docenas y por unidades', () => {
    expect(normalize('huevos', 'Huevo fresco L suelo EROSKI')).toMatchObject({ packageAmount: 12, packageUnit: 'ud' });
    expect(normalize('huevos', 'Huevo suelo M/L EROSKI')).toMatchObject({ packageAmount: 18, packageUnit: 'ud' });
  });

  it('packs y litros', () => {
    expect(normalize('cervezas', 'Cerveza SAN MIGUEL, pack lata 24x33')).toMatchObject({ packageAmount: 7920, packageUnit: 'ml' });
    expect(normalize('cervezas', 'Cerveza SAN MIGUEL, botella 1 litro')).toMatchObject({ packageAmount: 1000, packageUnit: 'ml' });
  });

  it('todos los fixtures se normalizan', () => {
    for (const f of ['verduras', 'huevos', 'cervezas']) {
      const { products } = parseEroskiPage(page(f));
      expect(products.length).toBeGreaterThan(0);
      for (const p of products) expect(normalizeEroskiProduct(p, 'x').ok, p.name).toBe(true);
    }
  });

  it('formatos: al peso, con coma decimal, sin tamaño y descartes', () => {
    expect(amount(item('Aguacate, al peso, compra mínima 500 g', 2.38))).toEqual([500, 'g']);
    expect(amount(item('Gilda, 40 uds, cubeta 2,1 kg', 31.99))).toEqual([2100, 'g']);
    expect(amount(item('Queso raro', 5, '1 KILO A 20,00 €'))).toEqual([250, 'g']);
    expect(amount(item('Lechuga Batavia, unidad', 1.19))).toEqual([1, 'ud']);
    expect(amount(item('Cosa rara', 1))).toBe('no se pudo determinar el tamaño del paquete');
    expect(amount(item('Fideo fino, paquete 900 kg', 2.59))).toBe('tamaño del paquete no creíble');
    expect(amount(item('Patata, malla 5 kg', 0))).toBe('precio no válido');
  });

  it('las reglas de mapeo reconocen sus productos', () => {
    const of = (name: string, categoryPath: string) => matchIngredient({ externalId: 'x', name, categoryPath });
    const category = (part: string) => SECTIONS.find((s) => s.path.includes(part))!.category;
    expect(of('Patata EUSKAL BASERRI, malla 5 kg', category('verduras-y-hortalizas'))).toBe('patata');
    expect(of('Leche entera KAIKU, brik 1 litro', category('leche-batidos'))).toBe('leche');
    expect(of('Dulce de leche LA LECHERA, lata 397 g', category('leche-batidos'))).toBeNull();
    expect(of('Azúcar blanco AZUCARERA, paquete 1 kg', category('azucar'))).toBe('azucar');
    expect(of('Sirope de ágave AZUCARERA, bocabajo 360 g', category('azucar'))).toBeNull();
    expect(of('Pasta piñones GALLO, paquete 450 g', category('legumbres-arroz-y-pasta'))).not.toBe('pinones');
    expect(of('Roulé con chalota y cebollino RIANS, tarrina 125 g', category('queso-y-membrillo'))).not.toBe('cebollino');
    expect(of('Crisp de sésamo y sal WASA, paquete 190 g', category('pan-de-molde'))).not.toBe('sesamo');
    expect(of('Agua mineral EVIAN, botella 1,5 litros', category('agua'))).toBe('agua');
  });
});

describe('conector con cliente simulado', () => {
  async function collect(getText: (url: string) => Promise<string>) {
    const stats: FetchStats = { read: 0, discarded: [], failedCategories: [] };
    const out: NormalizedProduct[] = [];
    for await (const p of createEroskiConnector({ client: { getText } }).fetchProducts({ limitCategories: 1, stats })) out.push(p);
    return { out, stats };
  }

  it('recorre las páginas enlazadas sin repetir productos', async () => {
    const urls: string[] = [];
    const { out, stats } = await collect(async (url) => {
      urls.push(url);
      return page(url.includes('pageNumber') ? 'huevos' : 'verduras') + page('verduras');
    });
    expect(urls).toHaveLength(2);
    expect(urls[1]).toMatch(/\?pageNumber=1$/);
    expect(new Set(out.map((p) => p.externalId)).size).toBe(out.length);
    expect(stats.read).toBe(out.length);
    expect(stats.failedCategories).toEqual([]);
  });

  it('apunta como fallo una página caída o una sección sin productos', async () => {
    const caida = await collect((url) => (url.includes('pageNumber') ? Promise.reject(new Error('HTTP 500')) : Promise.resolve(page('verduras'))));
    expect(caida.out.length).toBeGreaterThan(0);
    expect(caida.stats.failedCategories).toHaveLength(1);
    expect((await collect(async () => '<html></html>')).stats.failedCategories).toHaveLength(1);
  });
});
