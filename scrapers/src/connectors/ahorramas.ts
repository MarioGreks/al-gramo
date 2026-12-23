/**
 * Conector de Ahorramas (listados públicos de su tienda online).
 *
 *   GET /<sección>/?start=N&sz=100 -> productos en HTML, con el total "(81 productos)"
 *
 * Cada producto lleva su precio en `data-price`, el precio de referencia ("3,99€/LITRO") y, si va
 * al peso, los kilos de una pieza en `data-mediumweight`. robots.txt permite estas páginas.
 */
import { PoliteClient } from '../http.js';
import { computeUnitPrice, parseNumber, parsePackText, round3, type Amount } from '../normalize/units.js';
import type { Connector, FetchOptions, FetchStats, NormalizeResult, NormalizedProduct, RawItem } from '../types.js';

const BASE_URL = 'https://www.ahorramas.com';
const PAGE_SIZE = 100;

/**
 * Secciones que se leen (solo las que tienen ingredientes de cocina, para pedir pocas páginas)
 * y la ruta de categorías que se guarda. La ruta usa los nombres de Mercadona porque las reglas
 * de mapeo (`cat` en mapping/rules.ts) se apoyan en ellos.
 */
export const SECTIONS: { path: string; category: string }[] = [
  { path: 'frescos/verduras-y-hortalizas', category: 'Fruta y verdura > Verdura' },
  { path: 'frescos/frutas', category: 'Fruta y verdura > Fruta' },
  { path: 'frescos/carniceria', category: 'Carne > Carnes y aves' },
  { path: 'frescos/pescado-y-mariscos', category: 'Marisco y pescado > Pescado y marisco' },
  { path: 'frescos/huevos', category: 'Huevos, leche y mantequilla > Huevos' },
  { path: 'frescos/charcuteria', category: 'Charcutería y quesos > Charcutería' },
  { path: 'frescos/quesos', category: 'Charcutería y quesos > Quesos' },
  { path: 'alimentacion/panaderia', category: 'Panadería y pastelería > Pan' },
  { path: 'lacteos/leche', category: 'Huevos, leche y mantequilla > Leche' },
  { path: 'lacteos/bebidas-vegetales', category: 'Huevos, leche y mantequilla > Bebidas vegetales' },
  { path: 'lacteos/mantequilla-margarina-y-nata', category: 'Huevos, leche y mantequilla > Mantequilla y nata' },
  { path: 'lacteos/yogures-y-kefir', category: 'Postres y yogures > Yogures' },
  { path: 'alimentacion/arroces-pastas-y-legumbres', category: 'Arroz, legumbres y pasta > Arroz, legumbres y pasta' },
  { path: 'alimentacion/aceite-vinagre-y-sal', category: 'Aceite, especias y salsas > Aceite, vinagre y sal' },
  { path: 'alimentacion/tomate-frito-salsas-y-especias', category: 'Aceite, especias y salsas > Salsas y especias' },
  { path: 'alimentacion/harina-levadura-y-preparados', category: 'Panadería y pastelería > Harina y levadura' },
  { path: 'alimentacion/aperitivos-y-frutos-secos', category: 'Aperitivos > Aceitunas y frutos secos' },
  { path: 'alimentacion/conservas-de-pescado', category: 'Conservas, caldos y cremas > Conservas de pescado' },
  { path: 'alimentacion/conservas-vegetales', category: 'Conservas, caldos y cremas > Conservas vegetales' },
  { path: 'alimentacion/conservas-de-frutas', category: 'Conservas, caldos y cremas > Conservas de fruta' },
  { path: 'alimentacion/caldos-pures-y-sopas', category: 'Conservas, caldos y cremas > Caldos y sopas' },
  { path: 'alimentacion/azucar-y-edulcorantes', category: 'Azúcar, caramelos y chocolate > Azúcar y edulcorante' },
  { path: 'alimentacion/miel-y-mermeladas', category: 'Azúcar, caramelos y chocolate > Miel y mermelada' },
  { path: 'alimentacion/cacao-cafes-e-infusiones', category: 'Cacao, café e infusiones > Cacao y café' },
  { path: 'alimentacion/chocolates-golosinas-y-turrones', category: 'Azúcar, caramelos y chocolate > Chocolate' },
  { path: 'alimentacion/galletas-cereales-y-barritas', category: 'Cereales y galletas > Cereales y galletas' },
  { path: 'congelados/verduras-hortalizas-y-frutas-congeladas', category: 'Congelados > Verdura' },
  { path: 'congelados/pescado-y-marisco-congelado', category: 'Congelados > Pescado y marisco' },
  { path: 'bebidas/agua', category: 'Agua y refrescos > Agua' },
  { path: 'bebidas/zumos', category: 'Zumos > Zumos' },
  { path: 'bebidas/cerveza', category: 'Bodega > Cerveza' },
  { path: 'bebidas/vinos/vino-blanco', category: 'Bodega > Vino blanco' },
  { path: 'bebidas/vinos/vino-tinto', category: 'Bodega > Vino tinto' },
];

export interface AhorramasProduct {
  id: string;
  name: string;
  brand: string;
  /** Lo que cuesta la compra mínima: un envase, una pieza media o, al corte, unos gramos. */
  price: number;
  /** Precio de referencia ("3,99€/LITRO") o vacío. */
  reference: string;
  /** Kilos de una pieza media si se vende al peso; si no, null. */
  pieceKg: number | null;
  available: boolean;
  imageUrl: string | null;
}

const attr = (block: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(block)?.[1] ?? '';

/** Productos de una página de listado y total de la sección. */
export function parseAhorramasPage(html: string): { products: AhorramasProduct[]; total: number } {
  const products = html
    .split('<div class="product" data-pid="')
    .slice(1)
    .map((block): AhorramasProduct => {
      const info = JSON.parse(decodeURIComponent(attr(block, 'data-gtm-layer') || '%7B%7D')) as { name?: string; brand?: string };
      const reference = /class="unit-price-per-unit grey">([^<]*)</.exec(block)?.[1] ?? '';
      return {
        id: block.slice(0, block.indexOf('"')),
        name: (info.name ?? '').trim(),
        brand: (info.brand ?? '').trim(),
        price: Number(attr(block, 'data-price')),
        reference: reference.replace('&euro;', '€').replace(/\s+/g, ''),
        pieceKg: attr(block, 'data-price-kg') === 'true' ? Number(attr(block, 'data-mediumweight')) || null : null,
        available: attr(block, 'data-available') !== 'false',
        imageUrl: /class="tile-image"\s+src="([^"?]+)/.exec(block)?.[1] ?? null,
      };
    });
  return { products, total: Number(/\((\d+) productos?\)/.exec(html)?.[1] ?? products.length) };
}

/** Unidad base de cada precio de referencia de la web. */
const REFERENCE_UNITS: Record<string, { amount: number; unit: Amount['unit'] }> = {
  KILO: { amount: 1000, unit: 'g' },
  KG: { amount: 1000, unit: 'g' },
  'KG.PESOESC': { amount: 1000, unit: 'g' }, // conservas: por kilo escurrido
  '100GR.': { amount: 100, unit: 'g' },
  LITRO: { amount: 1000, unit: 'ml' },
  UNIDAD: { amount: 1, unit: 'ud' },
  DOCENA: { amount: 12, unit: 'ud' },
};

/** Cantidad que se compra por `price`: la pieza media o la del nombre, comprobadas con el precio de referencia. */
export function resolveAmount(p: AhorramasProduct): Amount | null {
  const stated: Amount | null = p.pieceKg ? { amount: Math.round(p.pieceKg * 1000), unit: 'g' } : parsePackText(p.name);
  const [, value, format] = /^([\d.,]+)€\/(.+)$/.exec(p.reference) ?? [];
  const base = REFERENCE_UNITS[format?.toUpperCase() ?? ''];
  // La web separa los miles también con coma: "1,072,50".
  const perBase = value ? parseNumber(value.replace(/[.,](?=\d{3}[.,])/g, '')) : 0;
  if (!base || !(perBase > 0)) return stated;
  const amount = (p.price / perBase) * base.amount;
  // El azafrán viene en 0,4 g: por debajo de 10 no se redondea a enteros.
  const byReference: Amount = { amount: amount < 10 && base.unit !== 'ud' ? round3(amount) : Math.round(amount), unit: base.unit };
  // "Pack 6 botellas 1l": el nombre da 1 l y el precio de referencia, los 6. Y un queso al corte de 3,2 kg
  // se cobra por 50 g. Lo declarado solo vale si cuadra con el precio.
  const ratio = stated?.unit === byReference.unit ? stated.amount / byReference.amount : 0;
  // El peso neto de una conserva es mayor que el escurrido, pero nunca menor ni más de tres veces mayor.
  const max = format!.toUpperCase() === 'KG.PESOESC' ? 3 : 1.05;
  return ratio > 0.95 && ratio < max ? stated : byReference;
}

/** Normaliza un producto de Ahorramas. Función pura (se prueba con fixtures). */
export function normalizeAhorramasProduct(p: AhorramasProduct, categoryPath: string): NormalizeResult {
  if (!p.available) return { ok: false, reason: 'no disponible' };
  if (!p.name) return { ok: false, reason: 'sin nombre' };
  if (!Number.isFinite(p.price) || p.price <= 0) return { ok: false, reason: 'precio no válido' };
  const size = resolveAmount(p);
  if (!size || size.amount <= 0) return { ok: false, reason: 'no se pudo determinar el tamaño del paquete' };
  const unitPrice = computeUnitPrice(p.price, size.amount, size.unit);
  if (!Number.isFinite(unitPrice)) return { ok: false, reason: 'precio por unidad no calculable' };
  return {
    ok: true,
    product: {
      externalId: p.id,
      name: p.name,
      brand: p.brand || null,
      packageAmount: size.amount,
      packageUnit: size.unit,
      price: p.price,
      unitPrice,
      categoryPath,
      imageUrl: p.imageUrl,
    },
  };
}

export function createAhorramasConnector(options: { client?: Pick<PoliteClient, 'getText'> } = {}): Connector {
  const client = options.client ?? new PoliteClient();
  return {
    slug: 'ahorramas',
    name: 'Ahorramas',
    normalizeRaw: (item: RawItem) => normalizeAhorramasProduct(item.product as AhorramasProduct, item.categoryPath),
    async *fetchProducts(opts: FetchOptions = {}): AsyncGenerator<NormalizedProduct> {
      const stats: FetchStats = opts.stats ?? { read: 0, discarded: [], failedCategories: [] };
      const log = opts.log ?? (() => {});
      const seen = new Set<string>();
      const sections = opts.limitCategories ? SECTIONS.slice(0, opts.limitCategories) : SECTIONS;
      log(`Ahorramas: ${sections.length} secciones por recorrer`);

      for (const [n, { path, category }] of sections.entries()) {
        let total = 1;
        for (let start = 0; start < total; start += PAGE_SIZE) {
          let page: ReturnType<typeof parseAhorramasPage>;
          try {
            page = parseAhorramasPage(await client.getText(`${BASE_URL}/${path}/?start=${start}&sz=${PAGE_SIZE}`));
            // Una página vacía dentro del total es un cambio de la web, no el final.
            if (page.products.length === 0) throw new Error('la página no trae productos');
          } catch (err) {
            log(`  aviso: ${category}, desde ${start}, omitida: ${(err as Error).message}`);
            stats.failedCategories.push(`${category} (desde ${start})`);
            continue;
          }
          total = page.total;
          for (const product of page.products) {
            if (seen.has(product.id)) continue; // el mismo producto puede estar en varias secciones
            seen.add(product.id);
            stats.read++;
            opts.rawSink?.({ categoryPath: category, product });
            const result = normalizeAhorramasProduct(product, category);
            if (result.ok) yield result.product;
            else stats.discarded.push({ externalId: product.id, name: product.name, reason: result.reason });
          }
        }
        log(`  ${n + 1}/${sections.length} ${category} (${stats.read} productos)`);
      }
    },
  };
}
