/**
 * Lectura de los SQL de semilla (supabase/seed/) para conocer los slugs
 * válidos de ingredientes y los que usan las recetas base.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
/** Raíz del repositorio (scrapers/src/mapping -> raíz). */
export const REPO_ROOT = resolve(here, '..', '..', '..');
export const INGREDIENTS_SEED = resolve(REPO_ROOT, 'supabase', 'seed', '01_ingredientes.sql');
export const RECIPES_SEED = resolve(REPO_ROOT, 'supabase', 'seed', '02_recetas.sql');

export interface SeedIngredient {
  slug: string;
  name: string;
  unit: 'g' | 'ml' | 'ud';
}

/** Ingredientes de 01_ingredientes.sql: ('slug', 'Nombre', 'categoría', 'pasillo', 'unidad', ...). */
export function loadSeedIngredients(path = INGREDIENTS_SEED): SeedIngredient[] {
  const sql = readFileSync(path, 'utf8');
  const out: SeedIngredient[] = [];
  const re = /^\('([a-z0-9_]+)',\s*'((?:[^']|'')*)',\s*'[^']*',\s*'[^']*',\s*'(g|ml|ud)'/gm;
  for (const m of sql.matchAll(re)) {
    out.push({ slug: m[1]!, name: m[2]!.replace(/''/g, "'"), unit: m[3] as SeedIngredient['unit'] });
  }
  return out;
}

export function loadValidSlugs(path = INGREDIENTS_SEED): Set<string> {
  return new Set(loadSeedIngredients(path).map((i) => i.slug));
}

/**
 * Slugs de ingredientes usados en 02_recetas.sql, con el número de recetas que
 * los usan. Las líneas de ingredientes tienen la forma 'slug:cantidad slug:cantidad?'.
 */
export function loadRecipeIngredientUsage(path = RECIPES_SEED): Map<string, number> {
  const usage = new Map<string, number>();
  if (!existsSync(path)) return usage;
  const sql = readFileSync(path, 'utf8');
  for (const m of sql.matchAll(/^\s*'([a-z0-9_]+:[^']*)'\)?[,;]?\s*$/gm)) {
    for (const token of m[1]!.split(/\s+/)) {
      const slug = token.split(':')[0]!;
      if (slug) usage.set(slug, (usage.get(slug) ?? 0) + 1);
    }
  }
  return usage;
}
