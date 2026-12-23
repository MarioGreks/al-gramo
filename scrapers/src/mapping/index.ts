/**
 * Asociación producto -> ingrediente: primero las correcciones manuales
 * (overrides.json) y después las reglas ordenadas (rules.ts).
 */
import overridesFile from './overrides.json' with { type: 'json' };
import { MAPPING_RULES, type MappingRule } from './rules.js';
import { matchesAny, normalizeText } from './text.js';
import type { NormalizedProduct } from '../types.js';

export type MatchableProduct = Pick<NormalizedProduct, 'externalId' | 'name' | 'categoryPath'>;

/** externalId -> slug (o null para forzar "sin ingrediente"). */
export type Overrides = Record<string, string | null>;

export function ruleMatches(rule: MappingRule, name: string, categoryPath: string): boolean {
  if (rule.cat && !rule.cat.some((c) => matchesAny(categoryPath, c))) return false;
  if (!rule.all.every((term) => matchesAny(name, term))) return false;
  if (rule.none?.some((term) => matchesAny(name, term))) return false;
  return true;
}

/** true si overrides.json decide este producto (aunque sea «sin ingrediente»). */
export function hasOverride(externalId: string): boolean {
  return Object.hasOwn(overridesFile, externalId);
}

/**
 * Devuelve el slug del ingrediente al que corresponde el producto o null.
 * Se pueden inyectar reglas y overrides propios (para pruebas).
 */
export function matchIngredient(
  product: MatchableProduct,
  rules: MappingRule[] = MAPPING_RULES,
  overrides: Overrides = overridesFile as Overrides,
): string | null {
  if (Object.hasOwn(overrides, product.externalId)) return overrides[product.externalId] ?? null;
  const name = normalizeText(product.name);
  const categoryPath = normalizeText(product.categoryPath);
  for (const rule of rules) {
    if (ruleMatches(rule, name, categoryPath)) return rule.slug;
  }
  return null;
}

export { MAPPING_RULES };
export type { MappingRule };
