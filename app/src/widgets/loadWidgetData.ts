import AsyncStorage from '@react-native-async-storage/async-storage';

import { findMenuId } from '@/lib/data/menus';
import { weekStart } from '@/lib/data/dates';
import { ACTIVE_HOUSEHOLD_KEY } from '@/lib/session';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { itemAmount, type WidgetData } from '@/lib/widgetView';

const unique = (ids: (string | null)[]) => [...new Set(ids.filter((id): id is string => id !== null))];

/**
 * Menú y lista de esta semana, pidiendo solo lo que enseñan los widgets: se ejecuta cada pocos
 * minutos y cargar el catálogo entero gastaría datos. Null si no hay sesión u hogar; lanza sin conexión.
 */
export async function loadWidgetData(): Promise<WidgetData | null> {
  if (!isSupabaseConfigured) return null;
  const { data: auth, error: authError } = await supabase.auth.getSession();
  if (authError) throw authError;
  const householdId = await AsyncStorage.getItem(ACTIVE_HOUSEHOLD_KEY);
  if (!auth.session || !householdId) return null;

  const week = weekStart();
  const empty: WidgetData = { savedAt: Date.now(), week, meals: [], items: [] };
  const menuId = await findMenuId(householdId, week);
  if (!menuId) return empty;

  const [meals, items] = await Promise.all([
    supabase.from('menu_meals').select('id, date, slot, recipe_id').eq('menu_id', menuId).in('slot', ['comida', 'cena']),
    supabase
      .from('shopping_items')
      .select('custom_name, product_id, packages, aisle, checked')
      .eq('household_id', householdId)
      .eq('menu_id', menuId)
      // Sin los recordatorios, que no tienen producto ni cuentan en la Lista.
      .or('custom_name.not.is.null,product_id.not.is.null'),
  ]);
  if (meals.error) throw meals.error;
  if (items.error) throw items.error;

  const [recipes, products] = await Promise.all([
    supabase.from('recipes').select('id, title, category, prep_minutes').in('id', unique(meals.data.map((m) => m.recipe_id))),
    supabase
      .from('products')
      .select('id, name, package_amount, package_unit')
      .in('id', unique(items.data.map((i) => (i.checked ? null : i.product_id)))),
  ]);
  if (recipes.error) throw recipes.error;
  if (products.error) throw products.error;
  const recipeById = new Map(recipes.data.map((r) => [r.id, r]));
  const productById = new Map(products.data.map((p) => [p.id, p]));

  return {
    ...empty,
    meals: meals.data.flatMap(({ recipe_id, ...m }) => {
      const recipe = recipeById.get(recipe_id);
      return recipe ? [{ ...m, title: recipe.title, category: recipe.category, minutes: recipe.prep_minutes }] : [];
    }),
    items: items.data.map((i) => {
      const product = i.product_id ? productById.get(i.product_id) : undefined;
      return {
        name: i.custom_name ?? product?.name ?? 'Producto',
        amount: i.custom_name
          ? ''
          : itemAmount(Number(i.packages ?? 0), Number(product?.package_amount ?? 0) || null, product?.package_unit ?? null),
        aisle: i.aisle,
        checked: i.checked,
      };
    }),
  };
}
