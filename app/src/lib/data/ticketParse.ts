/**
 * Algoritmo que saca la compra del texto de un ticket: productos, unidades o peso, precio y total.
 * No depende de quién haya pasado la foto a texto. No importa Supabase, así que se prueba con vitest.
 */
import { round2 } from '@/lib/planner';

import type { RawTicketLine } from './ticketMatch';

export type ParsedTicket = {
  store: string;
  /** 'YYYY-MM-DD', o null si no se lee. */
  date: string | null;
  /** Total impreso (0 = no se lee). */
  total: number;
  lines: RawTicketLine[];
};

const DATE = /\b(\d{2})[/.-](\d{2})[/.-](\d{4}|\d{2})\b/;
const TIME = /\b\d{1,2}:\d{2}\b/;
const HAS_NAME = /\p{L}{2}/u;
/** Cabecera de la tabla de productos: lo anterior son datos de la tienda. */
const TABLE_HEADER = /^(descripci[oó]n|art[ií]culo|producto|concepto)\b.*\b(importe|precio|p\.?\s?unit|euros?)\b/i;
const TOTAL = /^(importe\s+)?total\b(?!.*(art[ií]culos|ahorro|descuento|dto|iva\b(?!\s*incl)))|^(total\s+)?a pagar\b/i;
const NOT_PRODUCT =
  /^(sub\s?-?total|total|tarjeta|efectivo|entregado|entrega|cambio|visa|mastercard|iva|i\.v\.a|base imp|cuota|tel[eé]?f?|c\.?i\.?f|n\.?i\.?f|fecha|hora|caja|factura|has ahorrado|ahorro)\b/i;

/** Importe al final de la fila, con su símbolo y la letra o el porcentaje del IVA. */
const LAST_AMOUNT = /^(.*?)(-\s?)?(\d{1,4}[.,]\d{2})(-)?\s*(?:€|eur)?\s*(?:[a-e*]|\d{1,2}\s?%)?$/i;
/** "12 3 BARRA DE PAN": número de línea, unidades y nombre. */
const NUMBERED = /^(\d{1,3}) (?=\d{1,3} .*\p{L}{2})/u;
const AMOUNT = /\d{1,4}[.,]\d{2}(?!\d)/g;
/** Con tres decimales: "ARROZ 1 KG" es el nombre de un envase, no un peso. */
const WEIGHT = /(\d{1,3}[.,]\d{3})\s*kg\b/i;
const COUNT = /(\d{1,3})\s*(?:uds?\.?|unid\.?)?\s*[x×*]\s*\(?\s*(\d{1,4}[.,]\d{2})(?!\d)/i;
const COUNT_AFTER = /(\d{1,4}[.,]\d{2})\s*(?:€|eur)?\s*[x×*]\s*(\d{1,3})(?![\d.,])/i;

const num = (text: string) => Number(text.replace(',', '.'));
/** Un céntimo de margen: cada tienda redondea el peso a su manera. */
const near = (a: number, b: number) => Math.abs(a - b) < 0.015;

function lastAmount(row: string): { before: string; value: number } | null {
  const m = LAST_AMOUNT.exec(row);
  return m && { before: m[1].trim(), value: (m[2] || m[4] ? -1 : 1) * num(m[3]) };
}

/** "0,486 kg 2,44 €/kg 1,19", "2 x 1,25 2,50" o "1,25 x 2": solo vale si las cuentas cuadran. */
function readDetail(row: string) {
  const weight = WEIGHT.exec(row);
  const count = weight ? null : COUNT.exec(row);
  const after = weight || count ? null : COUNT_AFTER.exec(row);
  const found = weight ?? count ?? after;
  if (!found) return null;
  const rest = (row.slice(found.index + found[0].length).match(AMOUNT) ?? []).map(num);
  const unitPrice = weight ? rest.shift() : num(count ? count[2] : after![1]);
  if (!unitPrice) return null;
  const units = num(count ? count[1] : after ? after[2] : found[1]);
  const price = rest.pop() ?? null;
  const computed = round2(units * unitPrice);
  if (!computed || (price !== null && !near(computed, price))) return null;
  return {
    name: productName(row.slice(0, found.index)),
    printed: price !== null,
    price: price ?? computed,
    unitPrice,
    kg: weight ? units : 0,
    quantity: weight ? 1 : units,
  };
}

/** Quita el "1" de la columna de unidades. */
function productName(text: string): string {
  return text.trim().replace(/^1\s+(?=.*\p{L}{2})/u, '');
}

/** Nombre y unidades de "2 LECHE 1,25" o "LECHE 2 1,25" (ya sin el importe final). */
function readUnits(before: string, price: number): { text: string; quantity: number; unitPrice: number } {
  const unit = lastAmount(before);
  if (unit && unit.value > 0) {
    const quantity = Math.round(price / unit.value);
    const text = unit.before.replace(new RegExp(`^${quantity}\\s+|\\s+${quantity}$`), '');
    if (near(quantity * unit.value, price) && (quantity === 1 || text !== unit.before)) {
      return { text: productName(text), quantity, unitPrice: unit.value };
    }
  }
  return { text: productName(before), quantity: 1, unitPrice: price };
}

function readDate(rows: string[]): string | null {
  for (const row of rows) {
    const m = DATE.exec(row);
    if (m && Number(m[1]) <= 31 && Number(m[2]) <= 12) return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[2]}-${m[1]}`;
  }
  return null;
}

/** Quita la columna que numera las líneas, si la hay: esos números suben casi siempre, y las unidades no. */
function dropLineNumbers(rows: string[]): string[] {
  const numbers = rows.flatMap((r) => NUMBERED.exec(r)?.[1] ?? []).map(Number);
  const rising = numbers.filter((n, i) => i > 0 && n > numbers[i - 1]).length;
  return numbers.length >= 3 && rising >= 0.8 * (numbers.length - 1) ? rows.map((r) => r.replace(NUMBERED, '')) : rows;
}

/** Interpreta las filas de texto de un ticket, de arriba abajo. */
export function parseTicket(input: string[]): ParsedTicket {
  // Espacios que mete la lectura dentro de un número: "1, 19" → "1,19".
  const rows = dropLineNumbers(
    input.map((r) => r.replace(/\s+/g, ' ').replace(/(\d) ?([.,]) ?(\d{2,3})(?!\d)/g, '$1$2$3').trim()).filter(Boolean),
  );
  const lines: RawTicketLine[] = [];
  let pending = ''; // nombre a la espera de que la fila siguiente traiga su precio
  let total = 0;

  for (const [i, row] of rows.entries()) {
    if (TABLE_HEADER.test(row)) {
      lines.length = 0;
      pending = '';
      continue;
    }
    const amount = lastAmount(row);
    if (TOTAL.test(row)) {
      const next = amount ?? lastAmount(rows[i + 1] ?? '');
      if (next && (amount || !next.before)) {
        total = Math.max(0, next.value);
        break; // debajo solo quedan el pago y el IVA
      }
      continue;
    }
    if (NOT_PRODUCT.test(row) || DATE.test(row) || TIME.test(row)) continue;

    const last = lines.at(-1);
    const detail = readDetail(row);
    if (detail) {
      const { name, printed, ...values } = detail;
      const text = HAS_NAME.test(name) ? name : pending;
      if (text) lines.push({ text, ...values });
      // Lidl y otros: el producto ya salió con su importe y esta fila solo lo explica.
      else if (!printed && last && near(last.price, values.price)) Object.assign(last, values, { price: last.price });
      pending = '';
    } else if (amount && amount.value < 0) {
      // Descuento del producto de encima. unitPrice no cambia: sirve para reconocer el producto.
      if (last && last.price + amount.value > 0) last.price = round2(last.price + amount.value);
      pending = '';
    } else if (amount) {
      const { text, ...units } = readUnits(amount.before, amount.value);
      const name = HAS_NAME.test(text) ? text : pending;
      if (name && amount.value > 0) lines.push({ text: name, kg: 0, price: amount.value, ...units });
      pending = '';
    } else if (HAS_NAME.test(row)) {
      pending = productName(row);
    }
  }

  return { store: rows.find((r) => HAS_NAME.test(r)) ?? '', date: readDate(rows), total, lines };
}

/** Lo que falta (o sobra) para llegar al total impreso: avisa de líneas mal leídas. 0 si cuadra o no hay total. */
export function ticketGap(ticket: { total: number; lines: { price: number }[] }): number {
  return ticket.total ? round2(ticket.total - ticket.lines.reduce((sum, l) => sum + l.price, 0)) : 0;
}
