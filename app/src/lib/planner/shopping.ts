import { mealParts } from './parts';
import { productsByIngredient, resolveProductIngredient } from './substitutes';
import type {
  Ingredient,
  MenuAssignment,
  MissingItem,
  PantryItem,
  Person,
  Product,
  Recipe,
  ShoppingItem,
  ShoppingList,
  Staple,
  SubstituteMap,
} from './types';
import { convertAmount, round2, toIngredientUnit } from './units';

/** Orden de pasillos al recorrer un súper; los desconocidos van al final. */
export const AISLE_ORDER = [
  'fruta_verdura',
  'carne',
  'pescado',
  'charcuteria_quesos',
  'lacteos_huevos',
  'panaderia',
  'despensa',
  'conservas',
  'congelados',
  'aceites_especias',
  'bebidas',
];

const EPS = 1e-6;

export type BuildShoppingListInput = {
  assignments: MenuAssignment[];
  recipes: Recipe[];
  ingredients: Ingredient[];
  people: Person[];
  pantry: PantryItem[];
  products: Product[];
  /** ingredientId → productId elegido por el hogar. */
  preferredProductByIngredient?: Record<string, string>;
  staples?: Staple[];
  substitutes?: SubstituteMap;
};

/** Raciones totales de un grupo de comensales: Σ portionFactor. */
export function totalPortions(attendeeIds: string[], people: Person[]): number {
  return attendeeIds.reduce(
    (sum, id) => sum + (people.find((p) => p.id === id)?.portionFactor ?? 0),
    0,
  );
}

type Choice = { product: Product; packages: number; cost: number; leftover: number };

/**
 * Elige producto y nº de paquetes para `needed` (en la unidad del ingrediente).
 * Preferido si existe y es convertible; si no, mínimo coste total y, a igualdad, menos sobra.
 */
function chooseProduct(
  needed: number,
  ingredient: Ingredient,
  candidates: Product[],
  preferredId: string | undefined,
): Choice | null {
  const evaluate = (product: Product): Choice | null => {
    const pkg = toIngredientUnit(product.packageAmount, product.packageUnit, ingredient);
    if (!pkg || pkg.value <= 0) return null;
    const packages = Math.max(1, Math.ceil(needed / pkg.value - EPS));
    return {
      product,
      packages,
      cost: packages * product.price,
      leftover: Math.max(0, packages * pkg.value - needed),
    };
  };

  const preferred = preferredId ? candidates.find((p) => p.id === preferredId) : undefined;
  if (preferred) {
    const c = evaluate(preferred);
    if (c) return c;
  }
  let best: Choice | null = null;
  for (const product of candidates) {
    const c = evaluate(product);
    if (!c) continue;
    if (
      !best ||
      c.cost < best.cost - EPS ||
      (Math.abs(c.cost - best.cost) <= EPS && c.leftover < best.leftover - EPS)
    ) {
      best = c;
    }
  }
  return best;
}

/**
 * Lista de la compra al gramo: necesario por ingrediente (menú + básicos fijos − despensa)
 * convertido a paquetes reales. Los ingredientes sin producto se sustituyen si hay un sustituto
 * conocido; si no, van a `missing`.
 */
export function buildShoppingList(input: BuildShoppingListInput): ShoppingList {
  const { assignments, recipes, ingredients, people, products, pantry } = input;
  const preferred = input.preferredProductByIngredient ?? {};
  const ingById = new Map(ingredients.map((i) => [i.id, i]));
  const recipeById = new Map(recipes.map((r) => [r.id, r]));
  const catalog = { ingredients, products, substitutes: input.substitutes };

  // 1. Necesario por ingrediente (unidad del ingrediente).
  const needs = new Map<string, number>();
  const add = (id: string, amount: number) => needs.set(id, (needs.get(id) ?? 0) + amount);
  for (const a of assignments) {
    for (const part of mealParts(a, recipeById)) {
      const portions = totalPortions(part.attendeeIds, people);
      for (const ri of part.recipe.ingredients) {
        if (ri.optional) continue;
        add(ri.ingredientId, ri.amountPerServing * portions);
      }
    }
  }
  for (const s of input.staples ?? []) add(s.ingredientId, s.weeklyAmount);

  // 2. Resolver producto (con sustitución) y restar despensa.
  const pantryLeft = new Map<string, number>();
  for (const p of pantry) pantryLeft.set(p.ingredientId, (pantryLeft.get(p.ingredientId) ?? 0) + p.amount);

  const resolved = new Map<string, Ingredient | null>();
  const resolve = (id: string) => {
    if (!resolved.has(id)) resolved.set(id, resolveProductIngredient(id, catalog));
    return resolved.get(id)!;
  };

  // Primero los que se compran tal cual (consumen su propia despensa); después los sustituidos,
  // que pueden aprovechar lo que quede de la despensa del sustituto.
  const ids = [...needs.keys()].filter((id) => ingById.has(id));
  const direct = ids.filter((id) => resolve(id)?.id === id);
  const others = ids.filter((id) => resolve(id)?.id !== id);

  const groups = new Map<string, { ingredient: Ingredient; needed: number; substitutesFor: string[] }>();
  const missing: MissingItem[] = [];

  const takeFromPantry = (id: string, need: number) => {
    const have = pantryLeft.get(id) ?? 0;
    const used = Math.min(have, need);
    pantryLeft.set(id, have - used);
    return need - used;
  };

  for (const id of direct) {
    const remaining = takeFromPantry(id, needs.get(id)!);
    if (remaining <= EPS) continue;
    const ingredient = ingById.get(id)!;
    const g = groups.get(id) ?? { ingredient, needed: 0, substitutesFor: [] };
    g.needed += remaining;
    groups.set(id, g);
  }

  for (const id of others) {
    const original = ingById.get(id)!;
    // Despensa del propio ingrediente (p. ej. ya hay cebolleta en casa).
    const remaining = takeFromPantry(id, needs.get(id)!);
    if (remaining <= EPS) continue;
    const target = resolve(id);
    const conv = target && convertAmount(remaining, original.unit, target.unit, original.gramsPerUnit ?? target.gramsPerUnit);
    if (!target || !conv) {
      missing.push({ ingredientId: id, neededAmount: round2(remaining), unit: original.unit });
      continue;
    }
    const left = takeFromPantry(target.id, conv.value);
    if (left <= EPS) continue;
    const g = groups.get(target.id) ?? { ingredient: target, needed: 0, substitutesFor: [] };
    g.needed += left;
    g.substitutesFor.push(id);
    groups.set(target.id, g);
  }

  // 3. Producto y paquetes por grupo.
  const items: ShoppingItem[] = [];
  let total = 0;
  for (const g of groups.values()) {
    const candidates = productsByIngredient(products).get(g.ingredient.id) ?? [];
    const choice = chooseProduct(g.needed, g.ingredient, candidates, preferred[g.ingredient.id]);
    if (!choice) {
      missing.push({ ingredientId: g.ingredient.id, neededAmount: round2(g.needed), unit: g.ingredient.unit });
      continue;
    }
    const estimatedPrice = round2(choice.cost);
    total += estimatedPrice;
    items.push({
      ingredientId: g.ingredient.id,
      substitutesFor: g.substitutesFor,
      productId: choice.product.id,
      neededAmount: round2(g.needed),
      unit: g.ingredient.unit,
      packages: choice.packages,
      estimatedPrice,
      leftoverAmount: round2(choice.leftover),
      aisle: g.ingredient.aisle,
    });
  }

  const aisleRank = (a: string) => {
    const i = AISLE_ORDER.indexOf(a);
    return i === -1 ? AISLE_ORDER.length : i;
  };
  items.sort(
    (a, b) =>
      aisleRank(a.aisle) - aisleRank(b.aisle) ||
      a.aisle.localeCompare(b.aisle) ||
      (ingById.get(a.ingredientId)?.name ?? '').localeCompare(ingById.get(b.ingredientId)?.name ?? '', 'es'),
  );
  missing.sort((a, b) => (ingById.get(a.ingredientId)?.name ?? '').localeCompare(ingById.get(b.ingredientId)?.name ?? '', 'es'));

  return { items, missing, total: round2(total) };
}
