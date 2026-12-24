/**
 * Segunda pasada con Gemini sobre los productos que las reglas dejan sin ingrediente.
 * La llamada va por la Edge Function `clasificar-productos` (la clave de Gemini solo vive en Supabase)
 * y cada respuesta, también «ninguno», queda en `product_classifications` para no repetirla.
 * Si algo falla, los productos se quedan como los dejaron las reglas.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { hasOverride } from './mapping/index.js';
import { fetchAll } from './sync.js';
import type { MappedProduct, PackageUnit } from './types.js';

/** Productos por petición a Gemini. */
export const AI_BATCH_SIZE = 50;
/** Peticiones por súper y ejecución: con dos súperes, 20 al día de la cuota gratuita que también usa la app. */
export const AI_MAX_BATCHES = 10;
/** Un falso positivo mete un producto equivocado en la compra: ante la duda, sin ingrediente. */
export const MIN_CONFIDENCE = 0.9;
const PAUSE_MS = 6000; // unas 10 peticiones por minuto
const AI_RETRIES = 2;

export interface AiIngredient {
  id: string;
  slug: string;
  name: string;
  unit: PackageUnit;
  grams_per_unit: number | null;
}

export interface Classification {
  /** Sin ingrediente tras las reglas, antes de esta pasada. */
  before: number;
  after: number;
  /** Productos preguntados a Gemini en esta ejecución. */
  asked: number;
  /** Los que quedan por preguntar (tope diario o fallo). */
  pending: number;
  warning?: string;
}

/** La misma regla que usa la app para convertir: g↔ml siempre; con `ud` hace falta saber cuánto pesa. */
export function compatibleUnits(product: PackageUnit, ingredient: Pick<AiIngredient, 'unit' | 'grams_per_unit'>): boolean {
  return product === ingredient.unit || (product !== 'ud' && ingredient.unit !== 'ud') || Number(ingredient.grams_per_unit) > 0;
}

/**
 * Valida la respuesta de Gemini. Devuelve producto -> ingrediente (o null = ninguno).
 * Lo que no venga contestado no aparece y se volverá a preguntar.
 */
export function validateAnswers(
  batch: MappedProduct[],
  answers: unknown,
  ingredients: Map<string, AiIngredient>,
): Map<MappedProduct, AiIngredient | null> {
  const out = new Map<MappedProduct, AiIngredient | null>();
  if (!Array.isArray(answers)) return out;
  for (const answer of answers) {
    const { n, slug, confidence } = (answer ?? {}) as { n?: unknown; slug?: unknown; confidence?: unknown };
    const product = typeof n === 'number' ? batch[n] : undefined;
    if (!product || out.has(product)) continue;
    const ingredient = typeof slug === 'string' ? ingredients.get(slug) : undefined;
    const ok =
      ingredient && typeof confidence === 'number' && confidence >= MIN_CONFIDENCE && compatibleUnits(product.packageUnit, ingredient);
    out.set(product, ok ? ingredient : null);
  }
  return out;
}

/** Rellena `ingredientSlug` (en los propios objetos) con lo ya guardado y con lo que conteste Gemini hoy. */
export async function classifyProducts(
  supabase: SupabaseClient,
  supermarket: string,
  products: MappedProduct[],
  log: (message: string) => void = () => {},
  pauseMs = PAUSE_MS,
): Promise<Classification> {
  const unmatched = products.filter((p) => !p.ingredientSlug);
  const before = unmatched.length;
  // Una corrección a mano con null significa «sin ingrediente»: Gemini no la toca.
  let pending = unmatched.filter((p) => !hasOverride(p.externalId));
  let asked = 0;
  const result = (warning?: string): Classification => ({
    before,
    after: products.filter((p) => !p.ingredientSlug).length,
    asked,
    pending: pending.length,
    ...(warning ? { warning } : {}),
  });

  try {
    const ingredients = await fetchAll<AiIngredient>(
      (from, to) => supabase.from('ingredients').select('id, slug, name, unit, grams_per_unit').order('slug').range(from, to),
      'ingredientes',
    );
    const bySlug = new Map(ingredients.map((i) => [i.slug, i]));
    const byId = new Map(ingredients.map((i) => [i.id, i]));

    const saved = await fetchAll<{ external_id: string; name: string; ingredient_id: string | null }>(
      (from, to) =>
        supabase
          .from('product_classifications')
          .select('external_id, name, ingredient_id')
          .eq('supermarket', supermarket)
          .order('external_id')
          .range(from, to),
      'clasificaciones',
    );
    const cache = new Map(saved.map((s) => [s.external_id, s]));
    pending = pending.filter((p) => {
      const hit = cache.get(p.externalId);
      if (hit?.name !== p.name) return true; // nuevo o renombrado
      const ingredient = hit.ingredient_id ? byId.get(hit.ingredient_id) : undefined;
      if (ingredient && compatibleUnits(p.packageUnit, ingredient)) p.ingredientSlug = ingredient.slug;
      return false;
    });

    const batches = Math.min(AI_MAX_BATCHES, Math.ceil(pending.length / AI_BATCH_SIZE));
    const queue = [...pending];
    for (let i = 0; i < batches; i++) {
      if (i > 0) await new Promise((resolve) => setTimeout(resolve, pauseMs));
      const batch = queue.slice(i * AI_BATCH_SIZE, (i + 1) * AI_BATCH_SIZE);
      const body = {
        ingredients: ingredients.map(({ slug, name, unit }) => ({ slug, name, unit })),
        products: batch.map((p, n) => ({ n, name: p.name, category: p.categoryPath, unit: p.packageUnit })),
      };
      const ask = () => supabase.functions.invoke('clasificar-productos', { body });
      const statusOf = (e: unknown) => (e as { context?: { status?: number } } | null)?.context?.status;
      let { data, error } = await ask();
      // 502: Gemini saturado un momento. Con 429 (cuota) no se insiste.
      for (let retry = 0; retry < AI_RETRIES && statusOf(error) === 502; retry++) {
        await new Promise((resolve) => setTimeout(resolve, pauseMs * 5));
        ({ data, error } = await ask());
      }
      if (error) {
        const status = statusOf(error);
        return result(`Gemini no respondió${status ? ` (HTTP ${status})` : ''}: ${error.message}`);
      }
      const answers = validateAnswers(batch, (data as { items?: unknown } | null)?.items, bySlug);
      if (answers.size === 0) continue;
      const { error: saveError } = await supabase.from('product_classifications').upsert(
        [...answers].map(([p, ingredient]) => ({
          supermarket,
          external_id: p.externalId,
          name: p.name,
          ingredient_id: ingredient?.id ?? null,
        })),
        { onConflict: 'supermarket,external_id' },
      );
      // Sin guardar no se aplica: mañana no sabríamos de dónde salió.
      if (saveError) return result(`No se pudo guardar la clasificación: ${saveError.message}`);
      for (const [p, ingredient] of answers) if (ingredient) p.ingredientSlug = ingredient.slug;
      asked += answers.size;
      pending = pending.filter((p) => !answers.has(p));
      log(`  clasificados ${asked} con Gemini`);
    }
    return result();
  } catch (err) {
    return result(err instanceof Error ? err.message : String(err));
  }
}
