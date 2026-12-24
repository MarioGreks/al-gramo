/**
 * Lógica pura del ticket de compra: empareja cada línea leída con un producto del catálogo y
 * decide si es un ingrediente (va a la nevera) o un consumible (solo cuenta en el gasto).
 * No importa Supabase, así que se prueba con vitest.
 */
import type { ReceiptLine } from '@/lib/database.types';
import { round2, toIngredientUnit } from '@/lib/planner';
import type { AmountUnit, Ingredient } from '@/lib/planner';

import { parseDateString, toDateString } from './dates';
import type { PantryDelta } from './pantry';
import { formatPrice, type ShoppingEntry } from './shoppingRows';

/** Línea del ticket, tal como la saca `parseTicket`. */
export type RawTicketLine = {
  text: string;
  quantity: number;
  /** Kilos si se vende a peso; 0 si se vende por unidades. */
  kg: number;
  /** Precio de una unidad, o por kilo si se vende a peso (0 = no se lee). */
  unitPrice: number;
  /** Importe de la línea. */
  price: number;
};

/** Producto del catálogo, tenga o no ingrediente asociado. */
export type TicketProduct = {
  id: string;
  name: string;
  ingredientId: string | null;
  price: number;
  /** €/kg, €/l o €/ud según packageUnit. */
  unitPrice: number;
  packageAmount: number;
  packageUnit: AmountUnit;
};

export type TicketLine = RawTicketLine & {
  /** Producto reconocido, o null. */
  product: TicketProduct | null;
  ingredient: Ingredient | null;
  /** Cantidad comprada en la unidad del ingrediente (0 = no se sabe). */
  amount: number;
  /** Es un ingrediente de cocina: por defecto va a la nevera. */
  toPantry: boolean;
};

const IGNORED = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'con', 'en', 'al', 'a', 'y', 'e', 'hacendado']);

function tokens(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t && !IGNORED.has(t));
}

/** Los tickets abrevian ("SEMI", "PECH."): vale que una palabra sea el principio de la otra. */
function sameWord(a: string, b: string): boolean {
  if (a === b) return true;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.length >= 3 && long.startsWith(short);
}

/** Parecido de nombres de 0 a 1: sobre todo, cuántas palabras del ticket están en el producto. */
function nameScore(line: string[], product: string[]): number {
  if (line.length === 0 || product.length === 0) return 0;
  const found = line.filter((t) => product.some((p) => sameWord(t, p))).length;
  const covered = product.filter((p) => line.some((t) => sameWord(t, p))).length;
  return 0.7 * (found / line.length) + 0.3 * (covered / product.length);
}

/** Diferencia relativa entre el precio del ticket y el del producto (Infinity si no se pueden comparar). */
function priceGap(line: RawTicketLine, product: TicketProduct): number {
  const paid = line.unitPrice || (line.kg > 0 ? line.price / line.kg : line.price / line.quantity);
  if (line.kg > 0 && product.packageUnit !== 'g') return Infinity;
  const listed = line.kg > 0 ? product.unitPrice : product.price;
  return listed > 0 ? Math.abs(paid - listed) / listed : Infinity;
}

const MIN_NAME = 0.4;
const MIN_SCORE = 0.85;

function bestProduct(line: RawTicketLine, products: { product: TicketProduct; words: string[] }[]) {
  const words = tokens(line.text);
  let best: TicketProduct | null = null;
  let bestScore = MIN_SCORE;
  for (const { product, words: productWords } of products) {
    const name = nameScore(words, productWords);
    if (name < MIN_NAME) continue;
    const gap = priceGap(line, product);
    const score = name + (gap < 0.005 ? 0.4 : gap < 0.1 ? 0.2 : gap > 0.5 ? -0.3 : 0);
    if (score > bestScore) {
      best = product;
      bestScore = score;
    }
  }
  return best;
}

function purchased(line: RawTicketLine, product: TicketProduct, ingredient: Ingredient): number {
  const bought =
    line.kg > 0
      ? toIngredientUnit(line.kg * 1000, 'g', ingredient)
      : toIngredientUnit(line.quantity * product.packageAmount, product.packageUnit, ingredient);
  return bought ? round2(bought.value) : 0;
}

/** Cruza las líneas leídas con el catálogo del súper. Sin producto reconocido, o con uno sin ingrediente, solo es gasto. */
export function matchTicket(lines: RawTicketLine[], products: TicketProduct[], ingredients: Ingredient[]): TicketLine[] {
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  const indexed = products.map((product) => ({ product, words: tokens(product.name) }));

  return lines.map((line) => {
    const product = bestProduct(line, indexed);
    const ingredient = (product?.ingredientId && byId.get(product.ingredientId)) || null;
    const amount = product && ingredient ? purchased(line, product, ingredient) : 0;
    return { ...line, product, ingredient, amount, toPantry: amount > 0 };
  });
}

/** Se puede guardar en la nevera: es un ingrediente y se sabe la cantidad. */
export function canStore(line: TicketLine): boolean {
  return line.ingredient !== null && line.amount > 0;
}

/** Al marcar su producto en la lista, lo comprado ya entró en la nevera (los recordatorios sin producto no suman). */
export function alreadyStored(line: TicketLine, entries: ShoppingEntry[]): boolean {
  return entries.some((e) => e.kind === 'product' && e.checked && e.ingredientId === line.ingredient?.id);
}

/** Lo que se guarda del ticket: cambios en la nevera y líneas de la lista que quedan compradas. */
export function receiptPlan(stored: TicketLine[], entries: ShoppingEntry[]): { deltas: PantryDelta[]; itemIds: string[] } {
  const deltas = stored.flatMap((l) =>
    l.ingredient && canStore(l) ? [{ ingredientId: l.ingredient.id, delta: l.amount, unit: l.ingredient.unit }] : [],
  );
  const bought = new Set<string | null>(deltas.map((d) => d.ingredientId));
  const itemIds = entries.filter((e) => e.kind !== 'custom' && !e.checked && bought.has(e.ingredientId)).map((e) => e.id);
  return { deltas, itemIds };
}

/** Lo que se guarda de cada línea, también las que son solo gasto. El nombre es el del ticket: el producto reconocido puede ser de otra tienda. */
export function receiptLines(lines: TicketLine[]): ReceiptLine[] {
  // shortcut: la base admite 200 líneas y las demás se pierden, subir el límite si algún ticket lo supera.
  return lines.slice(0, 200).map(({ text, quantity, kg, unitPrice, price }) => ({
    name: text,
    quantity,
    kg,
    unitPrice,
    price,
  }));
}

/** Total impreso o, si no se lee, la suma de las líneas. */
export function ticketTotal(ticket: { total: number; lines: { price: number }[] }): number {
  return ticket.total || round2(ticket.lines.reduce((sum, l) => sum + l.price, 0));
}

/** Fecha de compra leída, u hoy si no se lee, no existe o es futura. */
export function purchaseDate(date: string | null, today: string): string {
  return date && date <= today && toDateString(parseDateString(date)) === date ? date : today;
}

/** Súper del ticket: aquel cuyo nombre aparece en el texto de la tienda, o null. */
export function findSupermarket<T extends { slug: string }>(store: string, supermarkets: T[]): T | null {
  const words = tokens(store);
  return supermarkets.find((s) => words.includes(s.slug)) ?? null;
}

/** "2 × 1,20 €", "0,486 kg × 1,99 €/kg" o "1 unidad"; si se pagó menos, añade "con descuento". */
export function ticketQuantity(line: Omit<RawTicketLine, 'text'>): string {
  // Más de un céntimo: cada tienda redondea el peso a su manera.
  const discounted = (line.kg || line.quantity) * line.unitPrice - line.price > 0.015;
  return quantityText(line) + (discounted ? ', con descuento' : '');
}

function quantityText(line: Omit<RawTicketLine, 'text'>): string {
  if (line.kg > 0) {
    const kilos = `${String(line.kg).replace('.', ',')} kg`;
    return line.unitPrice ? `${kilos} × ${formatPrice(line.unitPrice)}/kg` : kilos;
  }
  if (line.quantity === 1) return '1 unidad';
  return `${String(line.quantity).replace('.', ',')} × ${formatPrice(line.unitPrice || line.price / line.quantity)}`;
}
