import { supabase } from '@/lib/supabase';
import { buildShoppingList, recipesOfHousehold, round2 } from '@/lib/planner';
import type { MenuAssignment, Staple } from '@/lib/planner';

import { loadCatalog, loadCatalogFor } from './catalog';
import { fetchAll } from './fetchAll';
import { loadPantry, loadPeople, loadProducts, supermarketIdBySlug } from './household';
import { mapProducts } from './mappers';
import { toPantryRows, type PantryDelta } from './pantry';
import { pantryAfterMeals, toAssignment } from './cooking';
import { toDateString, weekStart } from './dates';
import { loadMenu, type MenuMealInfo } from './menus';
import {
  compareTotals,
  listToRows,
  purchasedAmount,
  rowsToEntries,
  type ShoppingEntry,
  type SupermarketTotal,
} from './shoppingRows';

const ID_CHUNK = 150;

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

/** Líneas de la lista de ese menú, con nombre de producto e ingrediente. */
export async function loadShoppingList(householdId: string, menuId: string): Promise<ShoppingEntry[]> {
  const rows = await fetchAll((from, to) =>
    supabase
      .from('shopping_items')
      .select('*')
      .eq('household_id', householdId)
      .eq('menu_id', menuId)
      .order('created_at')
      .order('id')
      .range(from, to),
  );
  if (rows.length === 0) return [];

  const productIds = [...new Set(rows.flatMap((r) => (r.product_id ? [r.product_id] : [])))];
  const chunks: string[][] = [];
  for (let i = 0; i < productIds.length; i += ID_CHUNK) chunks.push(productIds.slice(i, i + ID_CHUNK));
  const productRows = (
    await Promise.all(
      chunks.map(async (chunk) => {
        const { data, error } = await supabase.from('products').select('*').in('id', chunk);
        fail(error);
        return data ?? [];
      }),
    )
  ).flat();

  const { ingredients } = await loadCatalog();
  return rowsToEntries(
    rows,
    new Map(ingredients.map((i) => [i.id, i])),
    new Map(mapProducts(productRows).map((p) => [p.id, p])),
  );
}

/**
 * Comidas sin cocinar, de hoy en adelante, de las semanas entre la actual y `week` (sin incluirla):
 * su comida ya está en casa y no puede contarse otra vez.
 */
async function mealsBefore(householdId: string, week: string): Promise<MenuMealInfo[]> {
  const current = weekStart();
  if (week <= current) return [];
  const { data, error } = await supabase
    .from('menus')
    .select('id')
    .eq('household_id', householdId)
    .gte('week_start', current)
    .lt('week_start', week)
    .order('week_start');
  fail(error);
  const meals = (await Promise.all((data ?? []).map((m) => loadMenu(m.id)))).flat();
  const today = toDateString(new Date());
  return meals.filter((m) => !m.cookedAt && m.date >= today);
}

/**
 * Calcula la lista de la semana (menú no cocinado − despensa + básicos) y sustituye las filas
 * NO tachadas del menú. Se conservan las tachadas y las cosas sueltas. Devuelve total y nº de líneas.
 */
export async function generateShoppingList(
  householdId: string,
  menuId: string,
): Promise<{ total: number; count: number }> {
  const [menuRes, meals, people, pantry, stapleRes, preferredRes] = await Promise.all([
    supabase.from('menus').select('supermarket_id, week_start').eq('id', menuId).maybeSingle(),
    loadMenu(menuId),
    loadPeople(householdId),
    loadPantry(householdId),
    supabase.from('household_staples').select('ingredient_id, weekly_amount').eq('household_id', householdId),
    supabase.from('preferred_products').select('ingredient_id, product_id').eq('household_id', householdId),
  ]);
  fail(menuRes.error);
  fail(stapleRes.error);
  fail(preferredRes.error);

  const earlier = menuRes.data ? await mealsBefore(householdId, menuRes.data.week_start) : [];
  const catalog = await loadCatalogFor([...meals, ...earlier]);

  const supermarketId = menuRes.data?.supermarket_id ?? (await supermarketIdBySlug('mercadona'));
  const products = supermarketId
    ? await loadProducts(
        supermarketId,
        catalog.ingredients.map((i) => i.id),
      )
    : [];

  // Lo ya cocinado salió de la despensa en su momento: no se vuelve a comprar.
  const assignments: MenuAssignment[] = meals
    .filter((m) => !m.cookedAt)
    .map(toAssignment);
  const staples: Staple[] = (stapleRes.data ?? []).map((s) => ({
    ingredientId: s.ingredient_id,
    weeklyAmount: Number(s.weekly_amount),
  }));
  const preferredProductByIngredient = Object.fromEntries(
    (preferredRes.data ?? []).map((p) => [p.ingredient_id, p.product_id]),
  );

  const recipes = recipesOfHousehold(catalog.recipes, householdId);
  const list = buildShoppingList({
    assignments,
    recipes,
    ingredients: catalog.ingredients,
    people,
    pantry: pantryAfterMeals(earlier, recipes, people, pantry, { ingredients: catalog.ingredients, products }),
    products,
    preferredProductByIngredient,
    staples,
  });

  // Una sola transacción en el servidor: borra las líneas sin tachar y pone las nuevas.
  const rows = listToRows(householdId, menuId, list, catalog.ingredients);
  const { error } = await supabase.rpc('replace_shopping_items', {
    p_household: householdId,
    p_menu: menuId,
    p_rows: rows,
  });
  fail(error);
  return { total: list.total, count: list.items.length };
}

/** Súperes que se comparan: los que tienen conector en scrapers/. */
const COMPARED = ['mercadona', 'ahorramas'];

/** Coste de esa misma lista en cada súper con catálogo. */
export async function compareSupermarkets(entries: ShoppingEntry[]): Promise<SupermarketTotal[]> {
  const [{ ingredients }, { data, error }] = await Promise.all([
    loadCatalog(),
    supabase.from('supermarkets').select('*').in('slug', COMPARED),
  ]);
  fail(error);
  const ids = ingredients.map((i) => i.id);
  const supermarkets = await Promise.all(
    (data ?? [])
      .sort((a, b) => COMPARED.indexOf(a.slug) - COMPARED.indexOf(b.slug))
      .map(async ({ id, slug, name }) => ({ id, slug, name, products: await loadProducts(id, ids) })),
  );
  return compareTotals(entries, ingredients, supermarkets);
}

/**
 * Tacha o destacha una línea. Al tachar un producto, lo comprado entra en la despensa;
 * al destachar se resta (sin bajar de 0). Si otro móvil ya cambió la línea, no hace nada
 * y devuelve false (así la despensa no se suma dos veces).
 */
export async function toggleChecked(
  item: ShoppingEntry,
  checked: boolean,
): Promise<boolean> {
  const deltas: PantryDelta[] = [];
  if (item.kind === 'product' && item.ingredientId && item.packageAmount && item.packageUnit) {
    const { ingredients } = await loadCatalog();
    const ingredient = ingredients.find((i) => i.id === item.ingredientId);
    if (ingredient) {
      const added = purchasedAmount(item, { packageAmount: item.packageAmount, packageUnit: item.packageUnit }, ingredient);
      if (added > 0) {
        deltas.push({ ingredientId: ingredient.id, delta: checked ? added : -added, unit: ingredient.unit });
      }
    }
  }
  // La línea y la despensa cambian en la misma transacción.
  const { data, error } = await supabase.rpc('check_shopping_item', {
    p_item: item.id,
    p_checked: checked,
    p_pantry: toPantryRows(deltas),
  });
  fail(error);
  return data === true;
}

/** Vacía la lista de la compra de un menú (tachadas incluidas; lo ya guardado en la nevera se queda). */
export async function clearShoppingList(menuId: string): Promise<void> {
  const { error } = await supabase.from('shopping_items').delete().eq('menu_id', menuId);
  fail(error);
}

/** Añade una cosa suelta ("Papel de cocina") a la lista del menú. */
export async function addCustomItem(householdId: string, menuId: string, name: string): Promise<void> {
  const clean = name.trim();
  if (!clean) return;
  const { error } = await supabase
    .from('shopping_items')
    .insert({ household_id: householdId, menu_id: menuId, custom_name: clean });
  fail(error);
}

/** Pone o quita (null o 0) el precio a mano de una cosa suelta. */
export async function setCustomPrice(id: string, price: number | null): Promise<void> {
  const { error } = await supabase
    .from('shopping_items')
    .update({ estimated_price: price ? round2(price) : null })
    .eq('id', id);
  fail(error);
}

export async function deleteItem(id: string): Promise<void> {
  const { error } = await supabase.from('shopping_items').delete().eq('id', id);
  fail(error);
}

let channelCounter = 0;

/**
 * Avisa de cualquier cambio en la lista del hogar (otros móviles incluidos).
 * Devuelve la función para desuscribirse.
 */
/** Cambio recibido en tiempo real: tipo y fila nueva (o antigua, si se borró). */
export type ShoppingChange = {
  type: 'INSERT' | 'UPDATE' | 'DELETE';
  row: { id?: string; checked?: boolean | null; checked_by?: string | null; checked_at?: string | null; estimated_price?: number | string | null };
};

export function subscribeShoppingList(householdId: string, onChange: (change: ShoppingChange) => void): () => void {
  channelCounter += 1;
  const channel = supabase
    .channel(`shopping-items:${householdId}:${channelCounter}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'shopping_items', filter: `household_id=eq.${householdId}` },
      (payload) =>
        onChange({
          type: payload.eventType as ShoppingChange['type'],
          row: ((payload.eventType === 'DELETE' ? payload.old : payload.new) ?? {}) as ShoppingChange['row'],
        }),
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}
