/**
 * Conector de Mercadona (API pública, no oficial, de su tienda web).
 *
 *   GET /api/categories/?lang=es&wh=<almacén>      -> categorías y subcategorías
 *   GET /api/categories/<id>/?lang=es&wh=<almacén> -> subcategoría con grupos de productos
 *
 * Campos de producto que usamos: id, display_name, packaging, thumbnail y
 * price_instructions { unit_size, size_format, total_units, drained_weight,
 * unit_price (precio del paquete), bulk_price, is_pack, approx_size }.
 */
import { PoliteClient } from '../http.js';
import { computeUnitPrice, parseNumber, parsePackText, toBaseUnit, type Amount } from '../normalize/units.js';
import type { Connector, FetchOptions, FetchStats, NormalizeResult, NormalizedProduct, RawItem } from '../types.js';

const BASE_URL = 'https://tienda.mercadona.es/api';

/** Categorías de primer nivel que no son comida y se saltan (cuidado personal, limpieza...). */
const SKIPPED_TOP_CATEGORIES = new Set([20, 21, 22, 23, 25, 26]);

/** Marcas de las que reconocemos el nombre dentro del título del producto. */
const KNOWN_BRANDS = ['Hacendado', 'Deliplus', 'Bosque Verde', 'Compy'];

export interface MercadonaPriceInstructions {
  unit_size?: number | null;
  size_format?: string | null;
  total_units?: number | null;
  drained_weight?: number | null;
  unit_price?: string | null;
  bulk_price?: string | null;
  is_pack?: boolean;
  approx_size?: boolean;
  unit_name?: string | null;
}

export interface MercadonaProduct {
  id: string;
  display_name: string;
  packaging?: string | null;
  thumbnail?: string | null;
  price_instructions?: MercadonaPriceInstructions;
}

export interface MercadonaCategory {
  id: number;
  name: string;
  categories?: MercadonaCategory[];
  products?: MercadonaProduct[];
}

/** Extrae la marca si el título contiene una conocida; si no, null. */
export function extractBrand(name: string): string | null {
  const lower = name.toLowerCase();
  return KNOWN_BRANDS.find((b) => lower.includes(b.toLowerCase())) ?? null;
}

/** Cantidad total del paquete en g/ml/ud a partir de price_instructions (con respaldo en texto). */
export function resolveAmount(p: MercadonaProduct): Amount | null {
  const pi = p.price_instructions;
  if (!pi) return null;
  if (pi.unit_size && pi.size_format) {
    const base = toBaseUnit(pi.unit_size, pi.size_format);
    if (base) return base;
  }
  // Congelados vendidos por peso escurrido: el peso va en kg.
  if (pi.drained_weight) {
    const base = toBaseUnit(pi.drained_weight, 'kg');
    if (base) return base;
  }
  return parsePackText(`${p.display_name} ${p.packaging ?? ''}`);
}

/** Normaliza un producto de Mercadona. Función pura (se prueba con fixtures). */
export function normalizeMercadonaProduct(p: MercadonaProduct, categoryPath: string): NormalizeResult {
  const pi = p.price_instructions;
  if (!pi) return { ok: false, reason: 'sin price_instructions' };
  const price = parseNumber(pi.unit_price ?? '');
  if (!Number.isFinite(price) || price <= 0) return { ok: false, reason: 'precio no válido' };
  const size = resolveAmount(p);
  if (!size) return { ok: false, reason: 'no se pudo determinar el tamaño del paquete' };
  const unitPrice = computeUnitPrice(price, size.amount, size.unit);
  if (!Number.isFinite(unitPrice)) return { ok: false, reason: 'precio por unidad no calculable' };
  return {
    ok: true,
    product: {
      externalId: String(p.id),
      name: p.display_name.trim(),
      brand: extractBrand(p.display_name),
      packageAmount: size.amount,
      packageUnit: size.unit,
      price,
      unitPrice,
      categoryPath,
      imageUrl: p.thumbnail ?? null,
    },
  };
}

/**
 * Recorre recursivamente un nodo de categoría y devuelve (ruta relativa, producto)
 * de todos los productos que cuelgan de él.
 */
export function* walkProducts(
  node: MercadonaCategory,
  parentPath: string[] = [],
): Generator<{ path: string[]; product: MercadonaProduct }> {
  for (const product of node.products ?? []) yield { path: parentPath, product };
  for (const child of node.categories ?? []) yield* walkProducts(child, [...parentPath, child.name]);
}

export function createMercadonaConnector(
  options: { warehouse?: string; client?: PoliteClient } = {},
): Connector {
  const warehouse = options.warehouse || process.env.MERCADONA_WAREHOUSE || 'mad1';
  const client = options.client ?? new PoliteClient();
  const query = `lang=es&wh=${encodeURIComponent(warehouse)}`;

  return {
    slug: 'mercadona',
    name: 'Mercadona',
    normalizeRaw: (item: RawItem) =>
      normalizeMercadonaProduct(item.product as MercadonaProduct, item.categoryPath),
    async *fetchProducts(opts: FetchOptions = {}): AsyncGenerator<NormalizedProduct> {
      const stats: FetchStats = opts.stats ?? { read: 0, discarded: [], failedCategories: [] };
      const log = opts.log ?? (() => {});
      const seen = new Set<string>();

      const top = await client.getJson<{ results: MercadonaCategory[] }>(`${BASE_URL}/categories/?${query}`);
      const subcategories: { id: number; path: string[] }[] = [];
      for (const cat of top.results) {
        if (SKIPPED_TOP_CATEGORIES.has(cat.id)) continue;
        for (const sub of cat.categories ?? []) subcategories.push({ id: sub.id, path: [cat.name, sub.name] });
      }
      const selected = opts.limitCategories ? subcategories.slice(0, opts.limitCategories) : subcategories;
      log(`Mercadona (almacén ${warehouse}): ${selected.length} subcategorías por recorrer`);

      let n = 0;
      for (const sub of selected) {
        n++;
        let detail: MercadonaCategory;
        try {
          detail = await client.getJson<MercadonaCategory>(`${BASE_URL}/categories/${sub.id}/?${query}`);
        } catch (err) {
          log(`  aviso: subcategoría ${sub.id} (${sub.path.join(' > ')}) omitida: ${(err as Error).message}`);
          stats.failedCategories.push(sub.path.join(' > '));
          continue;
        }
        for (const { path, product } of walkProducts(detail)) {
          const id = String(product.id);
          if (seen.has(id)) continue; // el mismo producto puede estar en varias categorías
          seen.add(id);
          stats.read++;
          const categoryPath = [...sub.path, ...path].join(' > ');
          opts.rawSink?.({ categoryPath, product });
          const result = normalizeMercadonaProduct(product, categoryPath);
          if (result.ok) yield result.product;
          else stats.discarded.push({ externalId: id, name: product.display_name, reason: result.reason });
        }
        if (n % 10 === 0 || n === selected.length) {
          log(`  ${n}/${selected.length} subcategorías (${stats.read} productos)`);
        }
      }
    },
  };
}
