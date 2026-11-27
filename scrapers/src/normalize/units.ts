/**
 * Conversión de formatos de tamaño a gramos / mililitros / unidades.
 * Todas las funciones son puras.
 */
import type { PackageUnit } from '../types.js';

export interface Amount {
  amount: number;
  unit: PackageUnit;
}

/** Factores hacia la unidad base (g, ml, ud). */
const FACTORS: Record<string, Amount> = {
  kg: { amount: 1000, unit: 'g' },
  kilo: { amount: 1000, unit: 'g' },
  kilos: { amount: 1000, unit: 'g' },
  g: { amount: 1, unit: 'g' },
  gr: { amount: 1, unit: 'g' },
  grs: { amount: 1, unit: 'g' },
  gramo: { amount: 1, unit: 'g' },
  gramos: { amount: 1, unit: 'g' },
  mg: { amount: 0.001, unit: 'g' },
  l: { amount: 1000, unit: 'ml' },
  lt: { amount: 1000, unit: 'ml' },
  litro: { amount: 1000, unit: 'ml' },
  litros: { amount: 1000, unit: 'ml' },
  dl: { amount: 100, unit: 'ml' },
  cl: { amount: 10, unit: 'ml' },
  ml: { amount: 1, unit: 'ml' },
  ud: { amount: 1, unit: 'ud' },
  uds: { amount: 1, unit: 'ud' },
  unidad: { amount: 1, unit: 'ud' },
  unidades: { amount: 1, unit: 'ud' },
};

/** Redondea a 3 decimales para evitar ruido de coma flotante (0.1 * 3). */
export function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/** Redondea a 2 decimales (importes en euros). */
export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Convierte `value` expresado en `format` (kg, l, cl, ml, g, ud...) a g/ml/ud.
 * Devuelve null si el formato no se reconoce o el valor no es positivo.
 */
export function toBaseUnit(value: number, format: string): Amount | null {
  if (!Number.isFinite(value) || value <= 0) return null;
  const factor = FACTORS[format.trim().toLowerCase().replace(/\.$/, '')];
  if (!factor) return null;
  return { amount: round3(value * factor.amount), unit: factor.unit };
}

/** Convierte una cadena numérica con coma o punto decimal ("0,75", "1.5"). */
export function parseNumber(text: string): number {
  return Number(text.trim().replace(',', '.'));
}

const UNIT_PATTERN = '(kg|kilos?|gramos?|grs?|g|mg|litros?|lt|l|dl|cl|ml)';

/**
 * Extrae un tamaño de un texto libre ("Pack 6 x 1 L", "2x125 g", "500 g", "33 cl").
 * Los packs NxM devuelven N*M en la unidad base. Devuelve null si no hay tamaño.
 */
export function parsePackText(text: string): Amount | null {
  const lower = text.toLowerCase();
  const pack = new RegExp(`(\\d+)\\s*[x×]\\s*(\\d+(?:[.,]\\d+)?)\\s*${UNIT_PATTERN}(?![a-z])`).exec(lower);
  if (pack) {
    const base = toBaseUnit(parseNumber(pack[2]!), pack[3]!);
    if (base) return { amount: round3(base.amount * Number(pack[1])), unit: base.unit };
  }
  const single = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*${UNIT_PATTERN}(?![a-z])`).exec(lower);
  if (single) return toBaseUnit(parseNumber(single[1]!), single[2]!);
  return null;
}

/**
 * Precio por kg, por litro o por unidad según la unidad base:
 * g -> EUR/kg, ml -> EUR/l, ud -> EUR/ud.
 */
export function computeUnitPrice(price: number, amount: number, unit: PackageUnit): number {
  if (!(price >= 0) || !(amount > 0)) return NaN;
  return round2(unit === 'ud' ? price / amount : (price / amount) * 1000);
}
