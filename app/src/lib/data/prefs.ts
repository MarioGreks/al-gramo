import { supabase } from '@/lib/supabase';
import { parseMenuPrefs, type MenuPrefs } from '@/lib/menuPrefs';

/** Preferencias del menú guardadas para el hogar (compartidas entre móviles). */
export async function loadMenuPrefs(householdId: string): Promise<MenuPrefs> {
  const { data, error } = await supabase
    .from('households')
    .select('menu_prefs')
    .eq('id', householdId)
    .single();
  if (error) throw new Error(error.message);
  return parseMenuPrefs(data?.menu_prefs);
}

/**
 * Guarda las preferencias del hogar. Usa la función set_menu_prefs porque la política de
 * households solo deja actualizar la tabla a los administradores y esto lo puede hacer cualquier miembro.
 */
export async function saveMenuPrefs(householdId: string, prefs: MenuPrefs): Promise<void> {
  const { error } = await supabase.rpc('set_menu_prefs', {
    p_household: householdId,
    p_prefs: { ...prefs },
  });
  if (error) throw new Error(error.message);
}
