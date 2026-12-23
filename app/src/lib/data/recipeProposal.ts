import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';
import type { MealSlot } from '@/lib/planner';

import type { OwnRecipeForm } from './ownRecipeForm';

async function explain(error: unknown): Promise<string> {
  if (error instanceof FunctionsFetchError) return 'No hay conexión. Comprueba internet e inténtalo de nuevo.';
  if (error instanceof FunctionsHttpError) {
    const res = error.context as Response;
    if (res.status === 404) return 'Las propuestas de recetas aún no están activadas.';
    try {
      const body = (await res.json()) as { error?: unknown };
      if (typeof body.error === 'string' && body.error) return body.error;
    } catch {
      // Sin cuerpo legible: mensaje genérico.
    }
  }
  return 'Inténtalo de nuevo o escríbela tú.';
}

/**
 * Pide a la Edge Function `generar-receta` una receta para revisar. No guarda nada: devuelve los
 * datos del formulario. Lanza Error con un mensaje en español.
 */
export async function proposeRecipe(householdId: string, request: string, servings: number): Promise<OwnRecipeForm> {
  const { data, error } = await supabase.functions.invoke('generar-receta', {
    body: { householdId, request, servings },
  });
  if (error) throw new Error(await explain(error));
  // La función ya ha validado la respuesta de la IA (validar.ts).
  const r = data.recipe as Omit<OwnRecipeForm, 'servings' | 'extras' | 'mealSlots'> & { mealSlots: MealSlot[] };
  return { ...r, servings, extras: [] };
}
