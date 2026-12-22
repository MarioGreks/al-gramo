import type {
  Ingredient,
  PantryChange,
  PantryItem,
  Person,
  Product,
  Recipe,
  ShoppingItem,
} from './types';
import { resolveProductIngredient, type CatalogContext } from './substitutes';
import { convertAmount, round2, toIngredientUnit } from './units';

/** Suma `delta` al ingrediente (creándolo si no estaba). Devuelve una despensa nueva. */
function addToPantry(pantry: PantryItem[], ingredientId: string, delta: number): PantryItem[] {
  const exists = pantry.some((p) => p.ingredientId === ingredientId);
  if (!exists) return [...pantry, { ingredientId, amount: round2(Math.max(0, delta)) }];
  return pantry.map((p) =>
    p.ingredientId === ingredientId ? { ...p, amount: round2(Math.max(0, p.amount + delta)) } : p,
  );
}

/**
 * Al comprar: suma packages × packageAmount (convertido a la unidad del ingrediente).
 * Si el producto no se puede convertir a la unidad del ingrediente, no cambia nada.
 * Inmutable: devuelve una despensa nueva.
 */
export function applyPurchase(
  pantry: PantryItem[],
  item: Pick<ShoppingItem, 'packages'>,
  product: Pick<Product, 'packageAmount' | 'packageUnit'>,
  ingredient: Pick<Ingredient, 'id' | 'unit' | 'gramsPerUnit'>,
): PantryItem[] {
  const converted = toIngredientUnit(
    item.packages * product.packageAmount,
    product.packageUnit,
    ingredient,
  );
  if (!converted) return pantry;
  return addToPantry(pantry, ingredient.id, converted.value);
}

/**
 * Al cocinar: resta lo usado (ingredientes no opcionales × raciones de los comensales)
 * sin bajar de 0. Devuelve la despensa nueva y los cambios realmente aplicados
 * (delta negativo; solo de ingredientes que estaban en la despensa y se han gastado algo).
 * Con `catalog`, lo que no cubre el ingrediente sale del sustituto que se compró en su lugar.
 */
export function applyCooking(
  pantry: PantryItem[],
  recipe: Recipe,
  attendeeIds: string[],
  people: Person[],
  catalog?: CatalogContext,
): { pantry: PantryItem[]; changes: PantryChange[] } {
  const portions = attendeeIds.reduce(
    (sum, id) => sum + (people.find((p) => p.id === id)?.portionFactor ?? 0),
    0,
  );
  let next = pantry;
  const changes: PantryChange[] = [];
  /** Gasta hasta `need` del ingrediente y devuelve cuánto se ha gastado. */
  const take = (ingredientId: string, need: number) => {
    const used = Math.min(next.find((p) => p.ingredientId === ingredientId)?.amount ?? 0, need);
    if (used <= 0) return 0;
    next = addToPantry(next, ingredientId, -used);
    changes.push({ ingredientId, delta: -round2(used) });
    return used;
  };
  for (const ri of recipe.ingredients) {
    if (ri.optional) continue;
    const need = ri.amountPerServing * portions;
    const remaining = need - take(ri.ingredientId, need);
    if (remaining <= 0 || !catalog) continue;
    const original = catalog.ingredients.find((i) => i.id === ri.ingredientId);
    const target = resolveProductIngredient(ri.ingredientId, catalog);
    if (!original || !target || target.id === original.id) continue;
    const conv = convertAmount(remaining, original.unit, target.unit, original.gramsPerUnit ?? target.gramsPerUnit);
    if (conv) take(target.id, conv.value);
  }
  return { pantry: next, changes };
}

/** Marca todo lo que hay en la despensa como sobras (al cerrar la semana). Inmutable. */
export function markAsLeftovers(pantry: PantryItem[]): PantryItem[] {
  return pantry.map((p) => (p.amount > 0 ? { ...p, isLeftover: true } : p));
}

/** Cuántos ingredientes principales de la receta hay en la despensa (sin opcionales ni sal/aceite/especias). */
export function pantryCoverage(
  recipe: Recipe,
  ingredients: Ingredient[],
  pantry: PantryItem[],
): { have: number; total: number } {
  const spices = new Set(ingredients.filter((i) => i.aisle === 'aceites_especias').map((i) => i.id));
  const stocked = new Set(pantry.filter((p) => p.amount > 0).map((p) => p.ingredientId));
  const main = recipe.ingredients.filter((ri) => !ri.optional && !spices.has(ri.ingredientId));
  return { have: main.filter((ri) => stocked.has(ri.ingredientId)).length, total: main.length };
}
