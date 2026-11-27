import type { Ingredient, Product, SubstituteMap } from './types';

/**
 * Sustitutos por defecto cuando un ingrediente no tiene producto en el súper elegido.
 * Clave: slug del ingrediente que falta. Valor: slugs de sustitutos por orden de preferencia.
 */
export const DEFAULT_SUBSTITUTES: SubstituteMap = {
  cebolleta: ['cebolla'],
  cebollino: ['perejil', 'cebolla'],
  tomate_cherry: ['tomate'],
  pimiento_verde: ['pimiento_rojo'],
  pimiento_rojo: ['pimiento_verde'],
  pollo_troceado: ['muslo_pollo'],
  pavo_pechuga: ['pechuga_pollo'],
  yogur_griego: ['yogur_natural'],
  judias_verdes: ['judias_congeladas'],
  espinacas: ['espinacas_congeladas'],
  merluza: ['merluza_congelada'],
};

export type CatalogContext = {
  ingredients: Ingredient[];
  products: Product[];
  substitutes?: SubstituteMap;
};

/**
 * Devuelve el ingrediente cuyo producto se comprará: el propio si tiene algún producto;
 * si no, el primer sustituto con producto (y sin alérgenos que el original no tuviera);
 * si no hay ninguno, null.
 */
export function resolveProductIngredient(
  ingredientId: string,
  ctx: CatalogContext,
): Ingredient | null {
  const original = ctx.ingredients.find((i) => i.id === ingredientId);
  if (!original) return null;
  const hasProduct = (id: string) => ctx.products.some((p) => p.ingredientId === id);
  if (hasProduct(original.id)) return original;

  const map = ctx.substitutes ?? DEFAULT_SUBSTITUTES;
  for (const slug of map[original.slug] ?? []) {
    const sub = ctx.ingredients.find((i) => i.slug === slug);
    if (!sub || !hasProduct(sub.id)) continue;
    // Un sustituto no puede añadir alérgenos que el ingrediente original no tenía.
    if (sub.allergens.some((a) => !original.allergens.includes(a))) continue;
    return sub;
  }
  return null;
}
