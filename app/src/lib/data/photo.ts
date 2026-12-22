import { FunctionsFetchError, FunctionsHttpError, FunctionsRelayError } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';
import type { Ingredient } from '@/lib/planner';

import { loadCatalog } from './catalog';

export type PhotoMatch = { ingredient: Ingredient; amount: number; confidence: number };

type FunctionItem = { slug?: unknown; amount?: unknown; confidence?: unknown };

/** Mensaje para el usuario cuando la función de la foto no está desplegada. */
export const PHOTO_NOT_ENABLED = 'La foto aún no está activada. Mira docs/FOTO-NEVERA.md';

/** Mensaje cuando la función desplegada es una versión antigua que no entiende el audio. */
export const AUDIO_NOT_UPDATED = 'Para usar el audio hay que actualizar la función. Mira docs/FOTO-NEVERA.md';

/** Traduce el error de la Edge Function a un mensaje en español. */
export async function explainFunctionError(error: unknown, kind: 'foto' | 'audio' = 'foto'): Promise<string> {
  if (error instanceof FunctionsFetchError) return 'No hay conexión. Comprueba internet e inténtalo de nuevo.';
  if (error instanceof FunctionsRelayError) return PHOTO_NOT_ENABLED;
  if (error instanceof FunctionsHttpError) {
    const res = error.context as Response;
    if (res.status === 404) return PHOTO_NOT_ENABLED;
    if (res.status === 401) return 'Tu sesión ha caducado. Cierra la app y vuelve a entrar.';
    try {
      const body = (await res.json()) as { error?: unknown };
      if (typeof body.error === 'string' && body.error) {
        // Una función antigua pide `image` y rechaza el audio con un 400.
        if (kind === 'audio' && res.status === 400 && /imagen|formato/i.test(body.error)) return AUDIO_NOT_UPDATED;
        return body.error;
      }
    } catch {
      // Sin cuerpo legible: mensaje genérico.
    }
    if (res.status === 429) return 'Hoy se ha agotado la cuota gratuita de Gemini. Prueba más tarde.';
    if (kind === 'audio' && res.status === 400) return AUDIO_NOT_UPDATED;
  }
  return kind === 'audio'
    ? 'No se pudo entender el audio. Inténtalo de nuevo.'
    : 'No se pudo analizar la foto. Inténtalo de nuevo.';
}

/** Envía a la función la foto o el audio junto con el catálogo y cruza la respuesta con él. */
async function callFunction(
  media: { image: string } | { audio: string; audioMime: string },
  kind: 'foto' | 'audio',
): Promise<{ matches: PhotoMatch[]; transcript: string }> {
  const catalog = await loadCatalog();
  const bySlug = new Map(catalog.ingredients.map((i) => [i.slug, i]));
  const ingredients = catalog.ingredients.map((i) => ({ slug: i.slug, name: i.name, unit: i.unit }));

  const { data, error } = await supabase.functions.invoke('identificar-nevera', {
    body: { ...media, ingredients },
  });
  if (error) throw new Error(await explainFunctionError(error, kind));

  const items: FunctionItem[] = Array.isArray(data?.items) ? data.items : [];
  const transcript = typeof data?.transcript === 'string' ? data.transcript.trim() : '';
  return { matches: matchItems(items, bySlug), transcript };
}

/**
 * Envía la foto (JPEG en base64, sin prefijo) a la Edge Function `identificar-nevera` junto
 * con el catálogo, y devuelve lo reconocido. Lanza Error con un mensaje en español.
 */
export async function identifyFridgePhoto(base64: string): Promise<PhotoMatch[]> {
  return (await callFunction({ image: base64 }, 'foto')).matches;
}

/**
 * Envía un audio corto (base64, sin prefijo; `mime` p. ej. 'audio/mp4') a la misma función y
 * devuelve lo reconocido y el texto que ha entendido. Lanza Error con un mensaje en español.
 */
export async function identifyFridgeAudio(
  base64: string,
  mime: string,
): Promise<{ matches: PhotoMatch[]; transcript: string }> {
  return callFunction({ audio: base64, audioMime: mime }, 'audio');
}

/** Cruza la respuesta con el catálogo y descarta lo que no encaja. Exportada para pruebas. */
export function matchItems(items: FunctionItem[], bySlug: Map<string, Ingredient>): PhotoMatch[] {
  const out: PhotoMatch[] = [];
  for (const it of items) {
    const ingredient = typeof it.slug === 'string' ? bySlug.get(it.slug) : undefined;
    const amount = Number(it.amount);
    if (!ingredient || !Number.isFinite(amount) || amount <= 0) continue;
    const confidence = Math.min(1, Math.max(0, Number(it.confidence) || 0));
    out.push({ ingredient, amount, confidence });
  }
  return out;
}
