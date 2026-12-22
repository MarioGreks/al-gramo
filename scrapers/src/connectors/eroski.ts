/**
 * Conector de Eroski (páginas públicas de su supermercado online).
 *
 *   GET /es/supermercado/<sección>/<subsección>/?pageNumber=N -> 20 productos en HTML
 *
 * Cada producto lleva un JSON en `data-metrics` (id, nombre con el formato, marca y precio) y,
 * a veces, un precio de referencia ("1 KILO A 3,80 €"). robots.txt permite estas páginas.
 */
import { PoliteClient } from '../http.js';
import { computeUnitPrice, parseNumber, parsePackText, round3, type Amount } from '../normalize/units.js';
import type { Connector, FetchOptions, FetchStats, NormalizeResult, NormalizedProduct, RawItem } from '../types.js';

const BASE_URL = 'https://supermercado.eroski.es/es/supermercado';

/**
 * Secciones que se leen (solo las que tienen ingredientes de cocina, para pedir pocas páginas)
 * y la ruta de categorías que se guarda. La ruta usa los nombres de Mercadona porque las reglas
 * de mapeo (`cat` en mapping/rules.ts) se apoyan en ellos.
 */
export const SECTIONS: { path: string; category: string }[] = [
  { path: '2059698-frescos/2059710-verduras-y-hortalizas', category: 'Fruta y verdura > Verdura' },
  { path: '2059698-frescos/2059699-frutas', category: 'Fruta y verdura > Fruta' },
  { path: '2059698-frescos/2059746-carnes-y-aves', category: 'Carne > Carnes y aves' },
  { path: '2059698-frescos/2059722-pescados', category: 'Marisco y pescado > Pescado' },
  { path: '2059698-frescos/2059736-mariscos', category: 'Marisco y pescado > Marisco' },
  { path: '2059698-frescos/2059760-huevos', category: 'Huevos, leche y mantequilla > Huevos' },
  { path: '2059698-frescos/2059880-curados-y-embutidos', category: 'Charcutería y quesos > Curados y embutidos' },
  { path: '2059698-frescos/2059872-fiambres-y-cocidos', category: 'Charcutería y quesos > Fiambres y cocidos' },
  { path: '2059698-frescos/2059901-salchichas-pates-y-foie', category: 'Charcutería y quesos > Salchichas y patés' },
  { path: '2059698-frescos/2059858-queso-y-membrillo', category: 'Charcutería y quesos > Quesos' },
  { path: '2059698-frescos/2059783-panaderia-y-pasteleria', category: 'Panadería y pastelería > Pan y bollería' },
  { path: '2060118-dulces-y-desayuno/2060149-pan-de-molde-y-tostado', category: 'Panadería y pastelería > Pan de molde' },
  { path: '2059806-alimentacion/2059807-leche-batidos-y-bebidas-vegetales', category: 'Huevos, leche y mantequilla > Leche y bebidas vegetales' },
  { path: '2059806-alimentacion/2059851-mantequilla-nata-y-cremas', category: 'Huevos, leche y mantequilla > Mantequilla y nata' },
  { path: '2059806-alimentacion/2059818-yogures', category: 'Postres y yogures > Yogures' },
  { path: '2059806-alimentacion/2060029-legumbres-arroz-y-pasta', category: 'Arroz, legumbres y pasta > Arroz, legumbres y pasta' },
  { path: '2059806-alimentacion/2059988-aceite-vinagre-sal-harina-y-pan-rallado', category: 'Aceite, especias y salsas > Aceite, vinagre y sal' },
  { path: '2059806-alimentacion/2060056-salsas-y-especias', category: 'Aceite, especias y salsas > Salsas y especias' },
  { path: '2059806-alimentacion/2060067-aceitunas-y-encurtidos', category: 'Aperitivos > Aceitunas y encurtidos' },
  { path: '2059806-alimentacion/2060076-frutos-secos-patatas-y-snacks', category: 'Aperitivos > Frutos secos y snacks' },
  { path: '2059806-alimentacion/2060015-conservas-de-pescado', category: 'Conservas, caldos y cremas > Conservas de pescado' },
  { path: '2059806-alimentacion/2060001-conservas-vegetales', category: 'Conservas, caldos y cremas > Conservas vegetales' },
  { path: '2059806-alimentacion/2060042-platos-preparados', category: 'Conservas, caldos y cremas > Caldos y platos preparados' },
  { path: '2059806-alimentacion/4000017-comida-internacional', category: 'Comida internacional > Comida internacional' },
  { path: '2060118-dulces-y-desayuno/2060182-azucar-y-edulcorante', category: 'Azúcar, caramelos y chocolate > Azúcar y edulcorante' },
  { path: '2060118-dulces-y-desayuno/2060129-cacao-en-polvo-y-crema-de-cacao', category: 'Cacao, café e infusiones > Cacao' },
  { path: '2060118-dulces-y-desayuno/2060173-miel-y-mermelada', category: 'Azúcar, caramelos y chocolate > Miel y mermelada' },
  { path: '2060118-dulces-y-desayuno/5000189-cereales-y-barritas', category: 'Cereales y galletas > Cereales' },
  { path: '2060118-dulces-y-desayuno/2060135-galletas/2060136-galletas-clasicas', category: 'Cereales y galletas > Galletas' },
  { path: '2059919-congelados/2059942-patatas-verduras-y-setas', category: 'Congelados > Verdura' },
  { path: '2059919-congelados/2059927-pescado', category: 'Congelados > Pescado' },
  { path: '2059919-congelados/2059934-marisco', category: 'Congelados > Marisco' },
  { path: '2060211-bebidas/2060212-agua', category: 'Agua y refrescos > Agua' },
  { path: '2060211-bebidas/2060243-zumos-y-nectar', category: 'Zumos > Zumos' },
  { path: '2060211-bebidas/2060233-cervezas', category: 'Bodega > Cerveza' },
  { path: '2060211-bebidas/2060266-vinos-blancos', category: 'Bodega > Vino blanco' },
  { path: '2060211-bebidas/2060252-vinos-tintos', category: 'Bodega > Vino tinto' },
];

export interface EroskiProduct {
  id: string;
  name: string;
  brand: string;
  price: number;
  /** Texto del precio de referencia ("1 KILO A 3,80 €") o vacío. */
  reference: string;
}

const ENTITIES: Record<string, string> = { quot: '"', amp: '&', lt: '<', gt: '>', nbsp: ' ', apos: "'" };

function decodeEntities(text: string): string {
  return text.replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (all, dec, hex, name) => {
    if (dec) return String.fromCodePoint(Number(dec));
    if (hex) return String.fromCodePoint(parseInt(hex, 16));
    return ENTITIES[name] ?? all;
  });
}

/** Productos de una página de listado y número de la última página enlazada. */
export function parseEroskiPage(html: string): { products: EroskiProduct[]; lastPage: number } {
  const products: EroskiProduct[] = [];
  for (const block of html.split('<h2 class="product-title">').slice(1)) {
    const metrics = /data-metrics="([^"]+)"/.exec(block);
    if (!metrics) continue;
    const item = JSON.parse(decodeEntities(metrics[1]!)).ecommerce.items[0];
    products.push({
      id: String(item.item_id),
      name: String(item.item_name).trim(),
      brand: String(item.item_brand ?? '').trim(),
      price: Number(item.price),
      reference: decodeEntities(/class="quantity-text">([^<]*)</.exec(block)?.[1] ?? '').replace(/\s+/g, ' ').trim(),
    });
  }
  const pages = [...html.matchAll(/[?&]pageNumber=(\d+)/g)].map((m) => Number(m[1]));
  return { products, lastPage: Math.max(0, ...pages) };
}

/** Cantidad del envase: del formato (tras la última coma), por piezas o por el precio de referencia. */
export function resolveAmount(p: EroskiProduct): Amount | null {
  const format = p.name.split(', ').at(-1)!;
  const byText = parsePackText(format) ?? parsePackText(p.name);
  if (byText) return byText;

  const dozens = /(\d+)\s*docenas?\b/i.exec(format);
  if (dozens) return { amount: Number(dozens[1]) * 12, unit: 'ud' };
  const pieces = /(\d+)\s*(?:uds?|unid|unidades|cubitos|sobres|pastillas)\b/i.exec(p.name);
  if (pieces) return { amount: Number(pieces[1]), unit: 'ud' };

  const ref = /^1 (KILO|LITRO) A ([\d.,]+)/.exec(p.reference);
  const perUnit = ref ? parseNumber(ref[2]!) : 0;
  if (ref && perUnit > 0) return { amount: round3(Math.round((p.price / perUnit) * 1000)), unit: ref[1] === 'KILO' ? 'g' : 'ml' };

  return /\b(unidad|pieza|manojo)\b/i.test(format) ? { amount: 1, unit: 'ud' } : null;
}

/** Normaliza un producto de Eroski. Función pura (se prueba con fixtures). */
export function normalizeEroskiProduct(p: EroskiProduct, categoryPath: string): NormalizeResult {
  if (!Number.isFinite(p.price) || p.price <= 0) return { ok: false, reason: 'precio no válido' };
  const size = resolveAmount(p);
  if (!size) return { ok: false, reason: 'no se pudo determinar el tamaño del paquete' };
  // Errata de la web ("paquete 900 kg"): con un precio por kilo de 0 saldría siempre como el más barato.
  if (size.amount > 50_000) return { ok: false, reason: 'tamaño del paquete no creíble' };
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
      imageUrl: `https://supermercado.eroski.es/images/${p.id}.jpg`,
    },
  };
}

export function createEroskiConnector(options: { client?: Pick<PoliteClient, 'getText'> } = {}): Connector {
  const client = options.client ?? new PoliteClient();
  return {
    slug: 'eroski',
    name: 'Eroski',
    normalizeRaw: (item: RawItem) => normalizeEroskiProduct(item.product as EroskiProduct, item.categoryPath),
    async *fetchProducts(opts: FetchOptions = {}): AsyncGenerator<NormalizedProduct> {
      const stats: FetchStats = opts.stats ?? { read: 0, discarded: [], failedCategories: [] };
      const log = opts.log ?? (() => {});
      const seen = new Set<string>();
      const sections = opts.limitCategories ? SECTIONS.slice(0, opts.limitCategories) : SECTIONS;
      log(`Eroski: ${sections.length} secciones por recorrer`);

      for (const [n, { path, category }] of sections.entries()) {
        let lastPage = 0;
        for (let page = 0; page <= lastPage; page++) {
          let parsed: ReturnType<typeof parseEroskiPage>;
          try {
            parsed = parseEroskiPage(await client.getText(`${BASE_URL}/${path}/${page ? `?pageNumber=${page}` : ''}`));
            // Una sección sin productos es un cambio de la web, no una sección vacía.
            if (page === 0 && parsed.products.length === 0) throw new Error('la página no trae productos');
          } catch (err) {
            log(`  aviso: ${category}, página ${page + 1}, omitida: ${(err as Error).message}`);
            stats.failedCategories.push(`${category} (página ${page + 1})`);
            continue;
          }
          if (page === 0) lastPage = parsed.lastPage;
          for (const product of parsed.products) {
            if (seen.has(product.id)) continue; // el mismo producto puede salir en varias páginas
            seen.add(product.id);
            stats.read++;
            opts.rawSink?.({ categoryPath: category, product });
            const result = normalizeEroskiProduct(product, category);
            if (result.ok) yield result.product;
            else stats.discarded.push({ externalId: product.id, name: product.name, reason: result.reason });
          }
        }
        log(`  ${n + 1}/${sections.length} ${category}: ${lastPage + 1} páginas (${stats.read} productos)`);
      }
    },
  };
}
