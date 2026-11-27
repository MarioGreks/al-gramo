import { supabase } from '@/lib/supabase';
import type { PantryItem, Person, Product } from '@/lib/planner';

import { fetchAll } from './fetchAll';
import { mapPantryItem, mapPerson, mapProducts } from './mappers';

/** Personas activas del hogar. */
export async function loadPeople(householdId: string): Promise<Person[]> {
  const { data, error } = await supabase
    .from('people')
    .select('*')
    .eq('household_id', householdId)
    .eq('is_active', true)
    .order('created_at')
    .order('id');
  if (error) throw new Error(error.message);
  return (data ?? []).map(mapPerson);
}

/** Despensa del hogar (una fila por ingrediente). */
export async function loadPantry(householdId: string): Promise<PantryItem[]> {
  const rows = await fetchAll((from, to) =>
    supabase.from('pantry_items').select('*').eq('household_id', householdId).order('id').range(from, to),
  );
  return rows.map(mapPantryItem);
}

/** Id del supermercado por su slug ('mercadona'...), o null si no existe. */
export async function supermarketIdBySlug(slug: string): Promise<string | null> {
  const { data, error } = await supabase.from('supermarkets').select('id').eq('slug', slug).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.id ?? null;
}

const ID_CHUNK = 150;

/**
 * Productos activos del supermercado asociados a alguno de los ingredientes.
 * Devuelve [] si no hay (la tabla puede estar vacía).
 */
export async function loadProducts(supermarketId: string, ingredientIds: string[]): Promise<Product[]> {
  const unique = [...new Set(ingredientIds)];
  if (unique.length === 0) return [];
  // Se trocea la lista de ids para no desbordar la longitud de la URL.
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += ID_CHUNK) chunks.push(unique.slice(i, i + ID_CHUNK));
  const results = await Promise.all(
    chunks.map((chunk) =>
      fetchAll((from, to) =>
        supabase
          .from('products')
          .select('*')
          .eq('supermarket_id', supermarketId)
          .eq('is_active', true)
          .not('ingredient_id', 'is', null)
          .in('ingredient_id', chunk)
          .order('id')
          .range(from, to),
      ),
    ),
  );
  return mapProducts(results.flat());
}
