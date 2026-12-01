import { supabase } from '@/lib/supabase';

import { summarize, type RatingSummary } from './ratingsSummary';

export { summarize };
export type { RatingSummary };

async function myUserId(): Promise<string | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error(error.message);
  return data.session?.user.id ?? null;
}

/** Valoraciones del hogar por receta (una sola consulta). */
export async function loadRatings(householdId: string): Promise<Map<string, RatingSummary>> {
  const [{ data, error }, me] = await Promise.all([
    supabase.from('recipe_ratings').select('recipe_id, user_id, stars').eq('household_id', householdId),
    myUserId(),
  ]);
  if (error) throw new Error(error.message);
  return summarize(data ?? [], me);
}

/** Pone o cambia tu valoración (1 a 5 estrellas). */
export async function rateRecipe(householdId: string, recipeId: string, stars: number): Promise<void> {
  const user = await myUserId();
  if (!user) throw new Error('Sin sesión');
  const { error } = await supabase.from('recipe_ratings').upsert(
    { recipe_id: recipeId, household_id: householdId, user_id: user, stars, updated_at: new Date().toISOString() },
    { onConflict: 'recipe_id,household_id,user_id' },
  );
  if (error) throw new Error(error.message);
}

/** Quita tu valoración. */
export async function clearRating(householdId: string, recipeId: string): Promise<void> {
  const user = await myUserId();
  if (!user) throw new Error('Sin sesión');
  const { error } = await supabase
    .from('recipe_ratings')
    .delete()
    .eq('recipe_id', recipeId)
    .eq('household_id', householdId)
    .eq('user_id', user);
  if (error) throw new Error(error.message);
}
