import type { Supermarket } from '@/lib/database.types';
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

/** Súper de esa semana: el elegido en la Lista o, si no hay menú todavía, Mercadona. */
export async function weekSupermarket(householdId: string, week: string): Promise<Supermarket | null> {
  const menu = await supabase
    .from('menus')
    .select('supermarket_id')
    .eq('household_id', householdId)
    .eq('week_start', week)
    .maybeSingle();
  if (menu.error) throw new Error(menu.error.message);
  const id = menu.data?.supermarket_id;
  const query = supabase.from('supermarkets').select('*');
  const { data, error } = await (id ? query.eq('id', id) : query.eq('slug', 'mercadona')).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

const ID_CHUNK = 150;
const PRODUCTS_TTL_MS = 3 * 60 * 60 * 1000;
const productsCache = new Map<string, { at: number; products: Product[] }>();

/**
 * Productos activos del supermercado asociados a alguno de los ingredientes.
 * Devuelve [] si no hay (la tabla puede estar vacía).
 * Se guarda 3 horas en memoria y devuelve el mismo array: no modificarlo.
 */
export async function loadProducts(supermarketId: string, ingredientIds: string[]): Promise<Product[]> {
  const unique = [...new Set(ingredientIds)].sort();
  if (unique.length === 0) return [];
  const key = `${supermarketId}:${unique.join(',')}`;
  const cached = productsCache.get(key);
  if (cached && Date.now() - cached.at < PRODUCTS_TTL_MS) return cached.products;
  // Se trocea la lista de ids para no desbordar la longitud de la URL.
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += ID_CHUNK) chunks.push(unique.slice(i, i + ID_CHUNK));
  const results = await Promise.all(
    chunks.map((chunk) =>
      fetchAll((from, to) =>
        supabase
          .from('products')
          .select('id, ingredient_id, name, package_amount, package_unit, price, unit_price')
          .eq('supermarket_id', supermarketId)
          .eq('is_active', true)
          .not('ingredient_id', 'is', null)
          .in('ingredient_id', chunk)
          .order('id')
          .range(from, to),
      ),
    ),
  );
  const products = mapProducts(results.flat());
  if (products.length > 0) productsCache.set(key, { at: Date.now(), products });
  return products;
}
