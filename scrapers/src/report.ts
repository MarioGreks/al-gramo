/**
 * Informe de una ejecución: lectura, descartes, mapeo y cobertura de recetas.
 */
import type { Classification } from './classify.js';
import type { DiscardedProduct, MappedProduct } from './types.js';

export interface ReportInput {
  supermarket: string;
  read: number;
  products: MappedProduct[];
  discarded: DiscardedProduct[];
  /** slug de ingrediente -> nº de recetas que lo usan (de supabase/seed/). */
  recipeUsage: Map<string, number>;
  /** Resultado de la segunda pasada; ausente en modo prueba. */
  ai?: Classification;
}

export interface Coverage {
  total: number;
  covered: number;
  percent: number;
  /** Ingredientes de recetas sin ningún producto asociado, con su uso. */
  missing: { slug: string; recipes: number }[];
}

export function computeCoverage(products: MappedProduct[], recipeUsage: Map<string, number>): Coverage {
  const withProducts = new Set(products.map((p) => p.ingredientSlug).filter((s): s is string => !!s));
  const missing = [...recipeUsage.entries()]
    .filter(([slug]) => !withProducts.has(slug))
    .map(([slug, recipes]) => ({ slug, recipes }))
    .sort((a, b) => b.recipes - a.recipes || a.slug.localeCompare(b.slug));
  const total = recipeUsage.size;
  const covered = total - missing.length;
  return { total, covered, percent: total === 0 ? 0 : (covered / total) * 100, missing };
}

const pct = (n: number, d: number) => (d === 0 ? '0.0' : ((n / d) * 100).toFixed(1));

export function buildReport(input: ReportInput): string {
  const { products, discarded, recipeUsage } = input;
  const mapped = products.filter((p) => p.ingredientSlug).length;
  const lines: string[] = [];
  lines.push(`Informe de ${input.supermarket}`);
  lines.push('='.repeat(40));
  lines.push(`Productos leídos:        ${input.read}`);
  lines.push(`Productos normalizados:  ${products.length}`);
  lines.push(`Productos descartados:   ${discarded.length}`);

  const byReason = new Map<string, DiscardedProduct[]>();
  for (const d of discarded) byReason.set(d.reason, [...(byReason.get(d.reason) ?? []), d]);
  for (const [reason, items] of byReason) {
    lines.push(`  - ${reason}: ${items.length}`);
    for (const item of items.slice(0, 5)) lines.push(`      ${item.externalId} ${item.name}`);
  }

  lines.push(`Con ingrediente asociado: ${mapped} de ${products.length} (${pct(mapped, products.length)} %)`);

  const { ai } = input;
  if (ai) {
    lines.push(`Sin ingrediente: ${ai.before} tras las reglas -> ${ai.after} tras Gemini`);
    lines.push(`Preguntados a Gemini hoy: ${ai.asked}; pendientes de preguntar: ${ai.pending}`);
  } else {
    lines.push(`Sin ingrediente: ${products.length - mapped} (solo reglas)`);
  }

  if (recipeUsage.size === 0) {
    lines.push('Cobertura de recetas: no disponible (no se encontraron recetas en supabase/seed/).');
  } else {
    const cov = computeCoverage(products, recipeUsage);
    lines.push(
      `Cobertura de recetas: ${cov.covered} de ${cov.total} ingredientes usados en las recetas ` +
        `tienen producto (${cov.percent.toFixed(1)} %)`,
    );
    if (cov.missing.length > 0) {
      lines.push('Ingredientes de recetas SIN producto asociado (slug: nº de recetas):');
      for (const m of cov.missing) lines.push(`  - ${m.slug}: ${m.recipes}`);
    }
  }
  return lines.join('\n');
}

/** Detalle para afinar reglas: productos por ingrediente y productos sin ingrediente. */
export function buildMappingDetail(products: MappedProduct[]): string {
  const bySlug = new Map<string, MappedProduct[]>();
  for (const p of products) {
    const key = p.ingredientSlug ?? '(sin ingrediente)';
    bySlug.set(key, [...(bySlug.get(key) ?? []), p]);
  }
  const lines: string[] = [];
  for (const slug of [...bySlug.keys()].sort()) {
    const items = bySlug.get(slug)!;
    lines.push(`## ${slug} (${items.length})`);
    for (const p of items) {
      lines.push(`${p.externalId} | ${p.name} | ${p.packageAmount} ${p.packageUnit} | ${p.price} EUR | ${p.categoryPath}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}
