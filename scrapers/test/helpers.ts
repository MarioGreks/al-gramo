import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { MercadonaCategory, MercadonaProduct } from '../src/connectors/mercadona.js';
import { walkProducts } from '../src/connectors/mercadona.js';

const dir = resolve(dirname(fileURLToPath(import.meta.url)), 'fixtures');

export function readFixture<T>(name: string): T {
  return JSON.parse(readFileSync(resolve(dir, name), 'utf8')) as T;
}

export interface FixtureProduct {
  categoryPath: string;
  product: MercadonaProduct;
}

/** Todos los productos de los fixtures con su ruta "Categoría > Subcategoría > Grupo". */
export function fixtureProducts(): FixtureProduct[] {
  const tree = readFixture<{ results: MercadonaCategory[] }>('mercadona-categorias.json');
  const out: FixtureProduct[] = [];
  for (const top of tree.results) {
    for (const sub of top.categories ?? []) {
      let detail: MercadonaCategory;
      try {
        detail = readFixture<MercadonaCategory>(`mercadona-subcategoria-${sub.id}.json`);
      } catch {
        continue; // categoría sin fixture (p. ej. las que el conector se salta)
      }
      for (const { path, product } of walkProducts(detail)) {
        out.push({ categoryPath: [top.name, sub.name, ...path].join(' > '), product });
      }
    }
  }
  return out;
}

export function findFixture(namePrefix: string): FixtureProduct {
  const hit = fixtureProducts().find((f) => f.product.display_name.startsWith(namePrefix));
  if (!hit) throw new Error(`No hay producto de fixture que empiece por "${namePrefix}"`);
  return hit;
}
