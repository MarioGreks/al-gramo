import { supabase } from '@/lib/supabase';

import { invalidateCatalog } from './catalog';
import { toPerServing, validateRecipeForm, type OwnRecipeForm } from './ownRecipeForm';
import { syncShoppingList } from './shoppingSync';

export { toPerServing, type OwnRecipeForm };

/** Menús con comidas sin cocinar que usan la receta. Si la consulta falla, ninguno. */
async function menusUsingRecipe(id: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('menu_meals')
    .select('menu_id')
    .or(`recipe_id.eq.${id},side_recipe_id.eq.${id},alt_recipe_id.eq.${id}`)
    .is('cooked_at', null);
  if (error) console.warn('No se pudo actualizar la lista', error.message);
  return [...new Set((data ?? []).map((m) => m.menu_id))];
}

function syncMenus(menuIds: string[]): void {
  menuIds.forEach((menuId) => void syncShoppingList(menuId));
}

/** Receta propia lista para el formulario (cantidades para `base_servings` personas). */
export async function loadOwnRecipe(id: string): Promise<OwnRecipeForm> {
  const [recipe, ings] = await Promise.all([
    supabase.from('recipes').select('*').eq('id', id).single(),
    supabase.from('recipe_ingredients').select('ingredient_id, grams_per_serving').eq('recipe_id', id),
  ]);
  if (recipe.error) throw new Error(recipe.error.message);
  if (ings.error) throw new Error(ings.error.message);
  const r = recipe.data;
  return {
    title: r.title,
    category: r.category ?? 'verdura',
    prepMinutes: r.prep_minutes,
    mealSlots: r.meal_slots,
    servings: r.base_servings,
    ingredients: ings.data.map((i) => ({
      ingredientId: i.ingredient_id,
      amount: Math.round(Number(i.grams_per_serving) * r.base_servings * 100) / 100,
    })),
    extras: r.extra_ingredients ?? [],
    steps: r.steps ?? [],
  };
}

/** Crea o actualiza una receta del hogar y sustituye sus ingredientes. Devuelve su id. */
export async function saveOwnRecipe(householdId: string, form: OwnRecipeForm, id?: string): Promise<string> {
  const problem = validateRecipeForm(form);
  if (problem) throw new Error(problem);
  const values = {
    title: form.title.trim(),
    category: form.category,
    prep_minutes: form.prepMinutes,
    meal_slots: form.mealSlots,
    base_servings: form.servings,
    steps: form.steps.map((s) => s.trim()).filter(Boolean),
    extra_ingredients: form.extras.map((e) => e.trim()).filter(Boolean),
  };
  const perServing = toPerServing(form);
  const rowsFor = (rid: string) =>
    perServing.map((i) => ({ recipe_id: rid, ingredient_id: i.ingredientId, grams_per_serving: i.gramsPerServing }));

  if (id) {
    // Primero se guardan los ingredientes nuevos y luego se quitan los que sobran:
    // si algo falla a medias, la receta nunca se queda sin ingredientes.
    const up = await supabase.from('recipe_ingredients').upsert(rowsFor(id), { onConflict: 'recipe_id,ingredient_id' });
    if (up.error) throw new Error(up.error.message);
    const keep = perServing.map((i) => i.ingredientId);
    let del = supabase.from('recipe_ingredients').delete().eq('recipe_id', id);
    if (keep.length > 0) del = del.not('ingredient_id', 'in', `(${keep.join(',')})`);
    const delRes = await del;
    if (delRes.error) throw new Error(delRes.error.message);
    const { error } = await supabase.from('recipes').update(values).eq('id', id);
    if (error) throw new Error(error.message);
    invalidateCatalog();
    void menusUsingRecipe(id).then(syncMenus);
    return id;
  }

  const { data, error } = await supabase
    .from('recipes')
    .insert({ ...values, source: 'hogar', household_id: householdId })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  const rows = rowsFor(data.id);
  if (rows.length > 0) {
    const ins = await supabase.from('recipe_ingredients').insert(rows);
    if (ins.error) {
      // Sin ingredientes la receta no sirve: se deshace para poder reintentar.
      await supabase.from('recipes').delete().eq('id', data.id);
      throw new Error(ins.error.message);
    }
  }
  invalidateCatalog();
  return data.id;
}

/**
 * Fechas (aaaa-mm-dd) de las comidas sin cocinar que usan la receta: `dates` como plato o
 * guarnición y `altDates` como plato alternativo.
 */
export async function mealsUsingRecipe(id: string): Promise<{ dates: string[]; altDates: string[] }> {
  const { data, error } = await supabase
    .from('menu_meals')
    .select('date, alt_recipe_id')
    .or(`recipe_id.eq.${id},side_recipe_id.eq.${id},alt_recipe_id.eq.${id}`)
    .is('cooked_at', null)
    .order('date');
  if (error) throw new Error(error.message);
  const unique = (rows: typeof data) => [...new Set(rows.map((m) => m.date))];
  return {
    dates: unique(data.filter((m) => m.alt_recipe_id !== id)),
    altDates: unique(data.filter((m) => m.alt_recipe_id === id)),
  };
}

/** Borra la receta; la cascada quita sus ingredientes y sus comidas del menú. */
export async function deleteOwnRecipe(id: string): Promise<void> {
  // Antes de borrar: después, la cascada ya habrá quitado las comidas.
  const menuIds = await menusUsingRecipe(id);
  const { error } = await supabase.from('recipes').delete().eq('id', id);
  if (error) throw new Error(error.message);
  invalidateCatalog();
  syncMenus(menuIds);
}
