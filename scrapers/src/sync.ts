/**
 * Subida a Supabase (con la clave de servicio): upsert por lotes y desactivación
 * de los productos del súper que ya no aparecen en el catálogo (solo con lecturas completas).
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Connector, MappedProduct } from './types.js';

export const BATCH_SIZE = 500;

export interface SyncResult {
  upserted: number;
  deactivated: number;
  /** Slugs asignados por las reglas que no existen en la base de datos. */
  unknownSlugs: string[];
  /** Aviso si se omitió la desactivación por seguridad. */
  deactivationSkipped?: string;
}

/** Lee las credenciales del entorno o falla con un mensaje claro. */
export function requireSupabaseEnv(env: NodeJS.ProcessEnv = process.env): { url: string; key: string } {
  const url = env.SUPABASE_URL?.trim();
  const key = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const missing = [!url && 'SUPABASE_URL', !key && 'SUPABASE_SERVICE_ROLE_KEY'].filter(Boolean);
  if (missing.length > 0) {
    throw new Error(
      `Faltan variables de entorno: ${missing.join(', ')}. ` +
        'Defínelas en el archivo .env de la raíz del proyecto (ver .env.example) o como secretos de GitHub. ' +
        'Para probar sin Supabase usa --dry-run.',
    );
  }
  return { url: url!, key: key! };
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function fail(context: string, error: { message: string } | null): void {
  if (error) throw new Error(`Supabase (${context}): ${error.message}`);
}

/** Lee todas las filas de una consulta paginando de 1000 en 1000. */
export async function fetchAll<T>(
  build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  context: string,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build(from, from + 999);
    fail(context, error);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

export function createServiceClient(): SupabaseClient {
  const { url, key } = requireSupabaseEnv();
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function syncProducts(
  supermarket: Pick<Connector, 'slug' | 'name'>,
  products: MappedProduct[],
  client?: SupabaseClient,
  log: (message: string) => void = () => {},
  incomplete = false,
): Promise<SyncResult> {
  const supabase = client ?? createServiceClient();

  const { data: sm, error: smError } = await supabase
    .from('supermarkets')
    .upsert({ slug: supermarket.slug, name: supermarket.name }, { onConflict: 'slug' })
    .select('id')
    .single();
  fail('supermercado', smError);
  const supermarketId = (sm as { id: string }).id;

  const ingredients = await fetchAll<{ id: string; slug: string }>(
    (from, to) => supabase.from('ingredients').select('id, slug').order('slug').range(from, to),
    'ingredientes',
  );
  const ingredientIds = new Map(ingredients.map((i) => [i.slug, i.id]));
  const unknownSlugs = new Set<string>();

  const now = new Date().toISOString();
  const rows = products.map((p) => {
    let ingredientId: string | null = null;
    if (p.ingredientSlug) {
      ingredientId = ingredientIds.get(p.ingredientSlug) ?? null;
      if (!ingredientId) unknownSlugs.add(p.ingredientSlug);
    }
    return {
      supermarket_id: supermarketId,
      external_id: p.externalId,
      name: p.name,
      brand: p.brand,
      package_amount: p.packageAmount,
      package_unit: p.packageUnit,
      price: p.price,
      unit_price: p.unitPrice,
      ingredient_id: ingredientId,
      category_path: p.categoryPath,
      image_url: p.imageUrl,
      is_active: true,
      updated_at: now,
    };
  });

  let upserted = 0;
  for (const batch of chunk(rows, BATCH_SIZE)) {
    const { error } = await supabase.from('products').upsert(batch, { onConflict: 'supermarket_id,external_id' });
    fail('upsert de productos', error);
    upserted += batch.length;
    log(`  subidos ${upserted}/${rows.length}`);
  }

  // Con una lectura parcial, lo que falta puede seguir a la venta: no se desactiva nada.
  if (incomplete) {
    const deactivationSkipped =
      'Se omitió la desactivación: la lectura del catálogo está incompleta ' +
      '(categorías fallidas o --limit-categories).';
    return { upserted, deactivated: 0, unknownSlugs: [...unknownSlugs], deactivationSkipped };
  }

  // Desactiva lo que ya no está en el catálogo, salvo que la lectura parezca incompleta.
  const seen = new Set(products.map((p) => p.externalId));
  const active = await fetchAll<{ external_id: string }>(
    (from, to) =>
      supabase
        .from('products')
        .select('external_id')
        .eq('supermarket_id', supermarketId)
        .eq('is_active', true)
        .order('external_id')
        .range(from, to),
    'productos activos',
  );
  const stale = active.map((a) => a.external_id).filter((id) => !seen.has(id));
  let deactivated = 0;
  let deactivationSkipped: string | undefined;
  if (stale.length > 0 && stale.length > active.length * 0.5) {
    deactivationSkipped =
      `Se omitió la desactivación de ${stale.length} de ${active.length} productos activos ` +
      '(más de la mitad: la lectura del catálogo parece incompleta).';
  } else {
    for (const batch of chunk(stale, BATCH_SIZE)) {
      const { error } = await supabase
        .from('products')
        .update({ is_active: false, updated_at: now })
        .eq('supermarket_id', supermarketId)
        .in('external_id', batch);
      fail('desactivación de productos', error);
      deactivated += batch.length;
    }
  }

  return { upserted, deactivated, unknownSlugs: [...unknownSlugs], deactivationSkipped };
}
