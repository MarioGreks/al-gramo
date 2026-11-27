import { supabase } from '@/lib/supabase';
import { buildShoppingList } from '@/lib/planner';
import type { MenuAssignment, Staple } from '@/lib/planner';

import { loadCatalog } from './catalog';
import { fetchAll } from './fetchAll';
import { loadPantry, loadPeople, loadProducts, supermarketIdBySlug } from './household';
import { mapProducts } from './mappers';
import { adjustPantry } from './pantry';
import { loadMenu } from './menus';
import {
  listToRows,
  purchasedAmount,
  rowsToEntries,
  type ShoppingEntry,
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
 * Calcula la lista de la semana (menú no cocinado − despensa + básicos) y sustituye las filas
 * NO tachadas del menú. Se conservan las tachadas y las cosas sueltas. Devuelve total y nº de líneas.
 */
export async function generateShoppingList(
  householdId: string,
  menuId: string,
  _weekStart: string,
): Promise<{ total: number; count: number }> {
  const [menuRes, meals, catalog, people, pantry, stapleRes, preferredRes] = await Promise.all([
    supabase.from('menus').select('supermarket_id').eq('id', menuId).maybeSingle(),
    loadMenu(menuId),
    loadCatalog(),
    loadPeople(householdId),
    loadPantry(householdId),
    supabase.from('household_staples').select('ingredient_id, weekly_amount').eq('household_id', householdId),
    supabase.from('preferred_products').select('ingredient_id, product_id').eq('household_id', householdId),
  ]);
  fail(menuRes.error);
  fail(stapleRes.error);
  fail(preferredRes.error);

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
    .map((m) => ({ date: m.date, slot: m.slot, recipeId: m.recipeId, attendeeIds: m.attendeeIds }));
  const staples: Staple[] = (stapleRes.data ?? []).map((s) => ({
    ingredientId: s.ingredient_id,
    weeklyAmount: Number(s.weekly_amount),
  }));
  const preferredProductByIngredient = Object.fromEntries(
    (preferredRes.data ?? []).map((p) => [p.ingredient_id, p.product_id]),
  );

  const list = buildShoppingList({
    assignments,
    recipes: catalog.recipes,
    ingredients: catalog.ingredients,
    people,
    pantry,
    products,
    preferredProductByIngredient,
    staples,
  });

  // Filas a reemplazar: sin tachar y de ingrediente (las cosas sueltas no se tocan).
  const { data: stale, error: staleError } = await supabase
    .from('shopping_items')
    .select('id')
    .eq('household_id', householdId)
    .eq('menu_id', menuId)
    .eq('checked', false)
    .is('custom_name', null);
  fail(staleError);
  const staleIds = (stale ?? []).map((r) => r.id);
  for (let i = 0; i < staleIds.length; i += ID_CHUNK) {
    const { error } = await supabase
      .from('shopping_items')
      .delete()
      .in('id', staleIds.slice(i, i + ID_CHUNK));
    fail(error);
  }

  const rows = listToRows(householdId, menuId, list, catalog.ingredients);
  if (rows.length > 0) {
    const { error } = await supabase.from('shopping_items').insert(rows);
    fail(error);
  }
  return { total: list.total, count: list.items.length };
}

/**
 * Tacha o destacha una línea. Al tachar un producto, lo comprado entra en la despensa;
 * al destachar se resta (sin bajar de 0). Si otro móvil ya cambió la línea, no hace nada
 * y devuelve false (así la despensa no se suma dos veces).
 */
export async function toggleChecked(
  householdId: string,
  item: ShoppingEntry,
  checked: boolean,
  userId: string,
): Promise<boolean> {
  const patch = {
    checked,
    checked_by: checked ? userId : null,
    checked_at: checked ? new Date().toISOString() : null,
  };
  const { data, error } = await supabase
    .from('shopping_items')
    .update(patch)
    .eq('id', item.id)
    .eq('checked', !checked)
    .select('id');
  fail(error);
  if (!data || data.length === 0) return false;

  if (item.kind !== 'product' || !item.ingredientId || !item.packageAmount || !item.packageUnit) return true;
  try {
    const { ingredients } = await loadCatalog();
    const ingredient = ingredients.find((i) => i.id === item.ingredientId);
    if (!ingredient) return true;
    const added = purchasedAmount(item, { packageAmount: item.packageAmount, packageUnit: item.packageUnit }, ingredient);
    if (added <= 0) return true;
    await adjustPantry(householdId, [{ ingredientId: ingredient.id, delta: checked ? added : -added, unit: ingredient.unit }]);
  } catch (e) {
    // Sin despensa actualizada, la línea no debe quedar tachada.
    await supabase
      .from('shopping_items')
      .update({ checked: !checked, checked_by: null, checked_at: null })
      .eq('id', item.id);
    throw e;
  }
  return true;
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
  row: { id?: string; checked?: boolean | null; checked_by?: string | null; checked_at?: string | null };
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
