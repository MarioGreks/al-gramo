/**
 * Lectura de los SQL de semilla (supabase/seed/) para conocer los slugs
 * válidos de ingredientes y los que usan las recetas base.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
/** Raíz del repositorio (scrapers/src/mapping -> raíz). */
export const REPO_ROOT = resolve(here, '..', '..', '..');
/** Todos los .sql de supabase/seed/, en orden. */
function seedFiles(): string[] {
  const dir = resolve(REPO_ROOT, 'supabase', 'seed');
  return readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().map((f) => resolve(dir, f));
}

export interface SeedIngredient {
  slug: string;
  name: string;
  unit: 'g' | 'ml' | 'ud';
}

/** Ingredientes de las semillas: ('slug', 'Nombre', 'categoría', 'pasillo', 'unidad', ...). */
export function loadSeedIngredients(paths: string[] = seedFiles()): SeedIngredient[] {
  const sql = paths.filter((p) => existsSync(p)).map((p) => readFileSync(p, 'utf8')).join('\n');
  const out: SeedIngredient[] = [];
  const re = /^\('([a-z0-9_]+)',\s*'((?:[^']|'')*)',\s*'[^']*',\s*'[^']*',\s*'(g|ml|ud)'/gm;
  for (const m of sql.matchAll(re)) {
    out.push({ slug: m[1]!, name: m[2]!.replace(/''/g, "'"), unit: m[3] as SeedIngredient['unit'] });
  }
  return out;
}

export function loadValidSlugs(paths?: string[]): Set<string> {
  return new Set(loadSeedIngredients(paths).map((i) => i.slug));
}

/**
 * Slugs de ingredientes usados en las recetas de las semillas, con el número de recetas que
 * los usan. Las líneas de ingredientes tienen la forma 'slug:cantidad slug:cantidad?'.
 */
export function loadRecipeIngredientUsage(paths: string[] = seedFiles()): Map<string, number> {
  const usage = new Map<string, number>();
  const sql = paths.filter((p) => existsSync(p)).map((p) => readFileSync(p, 'utf8')).join('\n');
  for (const m of sql.matchAll(/^\s*'([a-z0-9_]+:[^']*)'\)?[,;]?\s*$/gm)) {
    for (const token of m[1]!.split(/\s+/)) {
      const slug = token.split(':')[0]!;
      if (slug) usage.set(slug, (usage.get(slug) ?? 0) + 1);
    }
  }
  return usage;
}
