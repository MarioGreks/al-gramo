/**
 * Funciones puras: filas de Supabase -> tipos del planificador (y al revés para la despensa).
 * No importan el cliente de Supabase, así que se pueden probar con vitest.
 */
import type {
  Ingredient as IngredientRow,
  PantryItem as PantryRow,
  Person as PersonRow,
  Product as ProductRow,
  Recipe as RecipeRow,
  RecipeIngredient as RecipeIngredientRow,
} from '@/lib/database.types';
import type { AmountUnit, Ingredient, PantryItem, Person, Product, Recipe } from '@/lib/planner';

/** Convierte a número (numeric de Postgres puede llegar como texto) con valor por defecto. */
function num(value: number | string | null | undefined, fallback: number): number {
  if (value === null || value === undefined) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function mapIngredient(row: IngredientRow): Ingredient {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    unit: row.unit,
    gramsPerUnit: row.grams_per_unit === null ? null : num(row.grams_per_unit, 0) || null,
    allergens: row.allergens ?? [],
    aisle: row.aisle,
  };
}

/** Receta con sus ingredientes (filas de recipe_ingredients de esa receta). */
export function mapRecipe(row: RecipeRow, ingredientRows: RecipeIngredientRow[]): Recipe {
  return {
    id: row.id,
    title: row.title,
    category: row.category ?? null,
    mealSlots: row.meal_slots ?? [],
    prepMinutes: row.prep_minutes ?? null,
    tags: row.tags ?? [],
    source: row.source,
    householdId: row.household_id,
    ingredients: ingredientRows.map((ri) => ({
      ingredientId: ri.ingredient_id,
      amountPerServing: num(ri.grams_per_serving, 0),
      optional: ri.optional ?? false,
    })),
    hasExtras: (row.extra_ingredients?.length ?? 0) > 0,
  };
}

/** Agrupa las filas de recipe_ingredients por receta y construye todas las recetas. */
export function mapRecipes(rows: RecipeRow[], ingredientRows: RecipeIngredientRow[]): Recipe[] {
  const byRecipe = new Map<string, RecipeIngredientRow[]>();
  for (const ri of ingredientRows) {
    const list = byRecipe.get(ri.recipe_id);
    if (list) list.push(ri);
    else byRecipe.set(ri.recipe_id, [ri]);
  }
  return rows.map((r) => mapRecipe(r, byRecipe.get(r.id) ?? []));
}

export function mapPerson(row: PersonRow): Person {
  return {
    id: row.id,
    portionFactor: num(row.portion_factor, 1.3),
    allergens: row.allergens ?? [],
    dislikedIngredientIds: row.disliked_ingredient_ids ?? [],
  };
}

export function mapPantryItem(row: PantryRow): PantryItem {
  return { ingredientId: row.ingredient_id, amount: num(row.amount, 0) };
}

/** Columnas de `products` que usa mapProduct (las mismas que pide loadProducts). */
type ProductColumns = Pick<
  ProductRow,
  'id' | 'ingredient_id' | 'name' | 'package_amount' | 'package_unit' | 'price' | 'unit_price'
>;

/**
 * Producto del planificador. Devuelve null si la fila no es utilizable
 * (sin ingrediente asociado, sin formato de envase o sin precio).
 */
export function mapProduct(row: ProductColumns): Product | null {
  if (!row.ingredient_id || !row.package_unit) return null;
  const packageAmount = num(row.package_amount, 0);
  if (packageAmount <= 0 || row.price === null || row.price === undefined) return null;
  const price = num(row.price, 0);
  return {
    id: row.id,
    ingredientId: row.ingredient_id,
    name: row.name,
    packageAmount,
    packageUnit: row.package_unit,
    price,
    // Si falta el precio por unidad se calcula a partir del envase (€/kg, €/l o €/ud).
    unitPrice:
      row.unit_price !== null && row.unit_price !== undefined
        ? num(row.unit_price, 0)
        : unitPriceFromPackage(price, packageAmount, row.package_unit),
  };
}

export function unitPriceFromPackage(price: number, packageAmount: number, unit: AmountUnit): number {
  if (packageAmount <= 0) return 0;
  return unit === 'ud' ? price / packageAmount : (price / packageAmount) * 1000;
}

export function mapProducts(rows: ProductColumns[]): Product[] {
  return rows.map(mapProduct).filter((p): p is Product => p !== null);
}

/** Foto de una receta con lo que exige su licencia. */
export type RecipePhoto = {
  url: string;
  author: string;
  title: string | null;
  license: string;
  licenseUrl: string | null;
  sourceUrl: string;
};

/** Sin crédito completo no hay foto: mostrarla incumpliría la licencia. */
export function toRecipePhoto(r: Partial<RecipeRow>): RecipePhoto | null {
  const { photo_url: url, photo_credit: author, photo_license: license, photo_source_url: sourceUrl } = r;
  if (!url || !author || !license || !sourceUrl) return null;
  return { url, author, title: r.photo_title ?? null, license, sourceUrl, licenseUrl: r.photo_license_url ?? null };
}
