import { supabase } from '@/lib/supabase';

import { menuIdOfMeal } from './recipeView';
import { createSerialQueue } from './serialQueue';
import { generateShoppingList } from './shopping';

const queue = createSerialQueue();

/**
 * Si el menú ya tiene lista de la compra, la recalcula (lo tachado y lo añadido a mano se conserva).
 * Nunca lanza: un fallo de la lista no debe romper el cambio del menú.
 */
export function syncShoppingList(menuId: string): Promise<void> {
  return queue(menuId, async () => {
    try {
      const { count, error } = await supabase
        .from('shopping_items')
        .select('id', { count: 'exact', head: true })
        .eq('menu_id', menuId);
      if (error) throw new Error(error.message);
      if (!count) return;
      const { data, error: menuError } = await supabase
        .from('menus')
        .select('household_id, week_start')
        .eq('id', menuId)
        .maybeSingle();
      if (menuError) throw new Error(menuError.message);
      if (!data) return;
      await generateShoppingList(data.household_id, menuId, data.week_start);
    } catch (e) {
      console.warn('No se pudo actualizar la lista', e);
    }
  });
}

/** Igual, partiendo de una comida del menú. */
export async function syncShoppingListOfMeal(menuMealId: string): Promise<void> {
  try {
    const menuId = await menuIdOfMeal(menuMealId);
    if (menuId) await syncShoppingList(menuId);
  } catch (e) {
    console.warn('No se pudo actualizar la lista', e);
  }
}
