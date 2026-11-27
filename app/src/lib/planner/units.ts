import type { AmountUnit, Ingredient } from './types';

export type Conversion = {
  value: number;
  /** true si la conversión no es exacta (ml ↔ g se toma 1:1, y cualquier cosa con ml y ud). */
  approximate: boolean;
};

/**
 * Convierte una cantidad entre g, ml y ud.
 * - g ↔ ud usa gramsPerUnit (hace falta; si no, null).
 * - ml ↔ g es 1:1 y se marca aproximado.
 * - ml ↔ ud pasa por gramos (1 ml = 1 g) y se marca aproximado.
 * Devuelve null si las unidades son incompatibles.
 */
export function convertAmount(
  amount: number,
  from: AmountUnit,
  to: AmountUnit,
  gramsPerUnit: number | null,
): Conversion | null {
  if (from === to) return { value: amount, approximate: false };
  if (from === 'g' && to === 'ml') return { value: amount, approximate: true };
  if (from === 'ml' && to === 'g') return { value: amount, approximate: true };
  if (gramsPerUnit == null || gramsPerUnit <= 0) return null;
  if (from === 'ud') return { value: amount * gramsPerUnit, approximate: to === 'ml' };
  if (to === 'ud') return { value: amount / gramsPerUnit, approximate: from === 'ml' };
  return null;
}

/** Atajo: convierte `amount` (en `from`) a la unidad del ingrediente, o null si no se puede. */
export function toIngredientUnit(
  amount: number,
  from: AmountUnit,
  ingredient: Pick<Ingredient, 'unit' | 'gramsPerUnit'>,
): Conversion | null {
  return convertAmount(amount, from, ingredient.unit, ingredient.gramsPerUnit);
}

/** Atajo inverso: de la unidad del ingrediente a `to`. */
export function fromIngredientUnit(
  amount: number,
  to: AmountUnit,
  ingredient: Pick<Ingredient, 'unit' | 'gramsPerUnit'>,
): Conversion | null {
  return convertAmount(amount, ingredient.unit, to, ingredient.gramsPerUnit);
}

/** Redondea a 2 decimales (cantidades y euros) evitando ruido de coma flotante. */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
