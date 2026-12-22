import { supabase } from '@/lib/supabase';
import type { AmountUnit } from '@/lib/planner';

import { fetchAll } from './fetchAll';

/** Una cosa de la nevera/despensa tal como la pinta la pantalla. */
export type PantryEntry = {
  ingredientId: string;
  amount: number;
  unit: AmountUnit;
  /** ISO de la última vez que cambió. */
  updatedAt: string;
};

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

/** Despensa del hogar con unidad y fecha de cambio (solo lo que queda: cantidad > 0). */
export async function loadPantryEntries(householdId: string): Promise<PantryEntry[]> {
  const rows = await fetchAll((from, to) =>
    supabase
      .from('pantry_items')
      .select('*')
      .eq('household_id', householdId)
      .gt('amount', 0)
      .order('id')
      .range(from, to),
  );
  return rows.map((r) => ({
    ingredientId: r.ingredient_id,
    amount: Number(r.amount),
    unit: r.unit,
    updatedAt: r.updated_at,
  }));
}

export type PantryDelta = { ingredientId: string; delta: number; unit: AmountUnit };

/** Los cambios en el formato que esperan las funciones SQL (sin los que no cambian nada). */
export function toPantryRows(deltas: PantryDelta[]) {
  return deltas
    .filter((d) => Number.isFinite(d.delta) && d.delta !== 0)
    .map((d) => ({ ingredient_id: d.ingredientId, delta: d.delta, unit: d.unit }));
}

/**
 * Suma (delta positivo) o resta (negativo, sin bajar de 0) en la despensa, de forma atómica
 * en el servidor: dos móviles a la vez no se pisan.
 */
export async function adjustPantry(householdId: string, deltas: PantryDelta[]): Promise<void> {
  const items = toPantryRows(deltas);
  if (items.length === 0) return;
  const { error } = await supabase.rpc('adjust_pantry', { p_household: householdId, p_items: items });
  fail(error);
}

/** Fija la cantidad exacta (corrección manual). */
export async function setPantryAmount(
  householdId: string,
  ingredientId: string,
  amount: number,
  unit: AmountUnit,
): Promise<void> {
  const { error } = await supabase.from('pantry_items').upsert(
    {
      household_id: householdId,
      ingredient_id: ingredientId,
      amount: Math.max(0, amount),
      unit,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'household_id,ingredient_id' },
  );
  fail(error);
}

/** Borra el ingrediente de la despensa ("Ya no queda"). */
export async function removePantryItem(householdId: string, ingredientId: string): Promise<void> {
  const { error } = await supabase
    .from('pantry_items')
    .delete()
    .eq('household_id', householdId)
    .eq('ingredient_id', ingredientId);
  fail(error);
}

/** Vacía toda la nevera del hogar. */
export async function clearPantry(householdId: string): Promise<void> {
  const { error } = await supabase.from('pantry_items').delete().eq('household_id', householdId);
  fail(error);
}

let channelCounter = 0;

/** Avisa de cualquier cambio en la despensa del hogar (otros móviles incluidos). Devuelve cómo desuscribirse. */
export function subscribePantry(householdId: string, onChange: () => void): () => void {
  channelCounter += 1;
  const channel = supabase
    .channel(`pantry-items:${householdId}:${channelCounter}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'pantry_items', filter: `household_id=eq.${householdId}` },
      () => onChange(),
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}
