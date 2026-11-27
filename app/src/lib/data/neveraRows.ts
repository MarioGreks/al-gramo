/**
 * Lógica pura de la nevera: cantidades legibles, pasos de los botones −/+, agrupación por pasillo,
 * búsqueda de ingredientes y cosas que llevan días. No importa Supabase, así que se prueba con vitest.
 */
import type { AmountUnit, Ingredient } from '@/lib/planner';
import { round2 } from '@/lib/planner';

import type { PantryEntry } from './pantry';
import { AISLES, OTHER_AISLE, normalizeAisle } from './shoppingRows';

export type NeveraItem = PantryEntry & { name: string; aisle: string };

export type NeveraGroup = { key: string; label: string; items: NeveraItem[] };

/** Días a partir de los cuales Pucherito avisa de que algo lleva mucho en la nevera. */
export const STALE_DAYS = 7;

function decimal(n: number): string {
  return String(n).replace('.', ',');
}

/** "1,2 kg", "750 g", "2 l", "250 ml", "6 ud". */
export function formatPantryAmount(amount: number, unit: AmountUnit): string {
  if (unit === 'ud') return `${decimal(round2(amount))} ud`;
  if (amount >= 1000) return `${decimal(round2(amount / 1000))} ${unit === 'g' ? 'kg' : 'l'}`;
  return `${decimal(Math.round(amount))} ${unit}`;
}

/** Paso de los botones −/+ según la unidad. */
export function amountStep(unit: AmountUnit): number {
  return unit === 'g' ? 50 : unit === 'ml' ? 100 : 1;
}

/** Texto del campo numérico ("1,5" o "1.5") a número ≥ 0; null si no es válido. */
export function parseAmount(text: string): number | null {
  const clean = text.trim().replace(',', '.');
  if (!clean) return null;
  const n = Number(clean);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Número para el campo de texto, con coma decimal. */
export function amountToText(amount: number): string {
  return decimal(round2(amount));
}

/** Une la despensa con el catálogo (se descartan cantidades 0 e ingredientes desconocidos). */
export function buildNeveraItems(entries: PantryEntry[], ingredients: Ingredient[]): NeveraItem[] {
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  return entries.flatMap((e) => {
    const ing = byId.get(e.ingredientId);
    return ing && e.amount > 0 ? [{ ...e, name: ing.name, aisle: normalizeAisle(ing.aisle) }] : [];
  });
}

/** Agrupa por pasillo (mismo orden que la Lista) y ordena por nombre dentro de cada uno. */
export function groupNevera(items: NeveraItem[]): NeveraGroup[] {
  return [...AISLES, OTHER_AISLE]
    .map((a) => ({
      ...a,
      items: items.filter((i) => i.aisle === a.key).sort((x, y) => x.name.localeCompare(y.name, 'es')),
    }))
    .filter((g) => g.items.length > 0);
}

/** Cosas que llevan más de STALE_DAYS días sin cambiar, las más antiguas primero. */
export function staleItems(items: NeveraItem[], now: Date = new Date()): NeveraItem[] {
  const limit = now.getTime() - STALE_DAYS * 24 * 60 * 60 * 1000;
  return items
    .filter((i) => {
      const t = Date.parse(i.updatedAt);
      return Number.isFinite(t) && t < limit;
    })
    .sort((a, b) => Date.parse(a.updatedAt) - Date.parse(b.updatedAt));
}

function plain(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Ingredientes cuyo nombre contiene el texto (sin tildes ni mayúsculas); exige 2 letras como mínimo. */
export function searchIngredients(ingredients: Ingredient[], query: string, limit = 8): Ingredient[] {
  const q = plain(query.trim());
  if (q.length < 2) return [];
  return ingredients
    .filter((i) => plain(i.name).includes(q))
    .sort((a, b) => {
      const sa = plain(a.name).startsWith(q) ? 0 : 1;
      const sb = plain(b.name).startsWith(q) ? 0 : 1;
      return sa - sb || a.name.localeCompare(b.name, 'es');
    })
    .slice(0, limit);
}
