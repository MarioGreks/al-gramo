/**
 * Lógica pura de la lista de la compra: filas de shopping_items <-> entradas de pantalla,
 * pasillos, formatos de cantidades y precios. No importa Supabase, así que se prueba con vitest.
 */
import { unitQuantityLabel } from '@/lib/amountLabels';
import type { ShoppingItemInsert, ShoppingItemRow } from '@/lib/database.types';
import { AISLE_ORDER, applyPurchase, buildShoppingList, round2 } from '@/lib/planner';
import type { AmountUnit, Ingredient, Product, ShoppingList } from '@/lib/planner';

const AISLE_NAMES: Record<string, string> = {
  fruta_verdura: 'Fruta y verdura',
  carne: 'Carne',
  pescado: 'Pescado',
  charcuteria_quesos: 'Charcutería y quesos',
  lacteos_huevos: 'Lácteos y huevos',
  panaderia: 'Panadería',
  despensa: 'Despensa',
  conservas: 'Conservas',
  congelados: 'Congelados',
  aceites_especias: 'Aceites y especias',
  bebidas: 'Bebidas',
};

/** Pasillos en el orden del súper, con su nombre para mostrar. */
export const AISLES: { key: string; label: string }[] = AISLE_ORDER.map((key) => ({ key, label: AISLE_NAMES[key] }));

export const OTHER_AISLE = { key: 'otros', label: 'Otros' };

/** Clave de pasillo conocida (las desconocidas o vacías pasan a 'otros'). */
export function normalizeAisle(aisle: string | null | undefined): string {
  return AISLES.some((a) => a.key === aisle) ? (aisle as string) : OTHER_AISLE.key;
}

export function aisleRank(aisle: string | null | undefined): number {
  const i = AISLES.findIndex((a) => a.key === aisle);
  return i === -1 ? AISLES.length : i;
}

/** Una línea de la lista tal como la pinta la pantalla. */
export type ShoppingEntry = {
  id: string;
  /** product: producto real; custom: cosa suelta; missing: ingrediente sin producto (recordatorio). */
  kind: 'product' | 'custom' | 'missing';
  ingredientId: string | null;
  productId: string | null;
  /** Nombre del producto, de la cosa suelta o (si falta) del ingrediente. */
  name: string;
  /** Nombre del ingrediente para el que se compra. */
  forName: string | null;
  neededAmount: number;
  unit: AmountUnit;
  packages: number;
  packageAmount: number | null;
  packageUnit: AmountUnit | null;
  price: number;
  /** Clave de pasillo ya normalizada. */
  aisle: string;
  checked: boolean;
};

function decimal(n: number): string {
  return String(n).replace('.', ',');
}

/** "210 g", "1,5 kg", "250 ml", "2 l", "3 unidades". */
export function formatAmount(amount: number, unit: AmountUnit): string {
  if (unit === 'ud') {
    const n = round2(amount);
    return `${decimal(n)} ${n === 1 ? 'unidad' : 'unidades'}`;
  }
  if (amount >= 1000) return `${decimal(round2(amount / 1000))} ${unit === 'g' ? 'kg' : 'l'}`;
  // Menos de 1 g o 1 ml (especias): "0 g" confunde.
  if (amount > 0 && amount < 1) return unit === 'g' ? 'una pizca' : 'unas gotas';
  return `${decimal(Math.round(amount))} ${unit}`;
}

/** "38,40 €". */
export function formatPrice(euros: number): string {
  return `${round2(euros).toFixed(2).replace('.', ',')} €`;
}

/** "1 paquete de 1 kg", "2 paquetes de 500 g". */
export function packageLabel(packages: number, packageAmount: number | null, packageUnit: AmountUnit | null): string {
  const base = `${packages} ${packages === 1 ? 'paquete' : 'paquetes'}`;
  return packageAmount && packageUnit ? `${base} de ${formatAmount(packageAmount, packageUnit)}` : base;
}

/** Cantidad necesaria: por unidades usa el nombre ("4½ dientes de ajo"); si no, "70 g". */
function neededLabel(e: ShoppingEntry): string {
  return e.unit === 'ud' ? unitQuantityLabel(e.neededAmount, e.forName ?? e.name) : formatAmount(e.neededAmount, e.unit);
}

/** Segunda línea de la fila: "Usas 70 g · paquete de 210 g" o "Usas 1,2 kg · 2 paquetes de 1 kg". */
export function detailLine(e: ShoppingEntry): string {
  if (e.kind === 'custom') return '';
  if (e.kind === 'missing') return `Necesitas ${neededLabel(e)}`;
  const pack =
    e.packages === 1
      ? e.packageAmount && e.packageUnit
        ? `paquete de ${formatAmount(e.packageAmount, e.packageUnit)}`
        : 'paquete'
      : packageLabel(e.packages, e.packageAmount, e.packageUnit);
  return `Usas ${neededLabel(e)} · ${pack}`;
}

/** Filas a insertar para una lista calculada: productos y, sin producto, recordatorios. */
export function listToRows(
  householdId: string,
  menuId: string,
  list: ShoppingList,
  ingredients: Ingredient[],
): ShoppingItemInsert[] {
  const aisleOf = new Map(ingredients.map((i) => [i.id, i.aisle]));
  const rows: ShoppingItemInsert[] = list.items.map((it) => ({
    household_id: householdId,
    menu_id: menuId,
    ingredient_id: it.ingredientId,
    custom_name: null,
    product_id: it.productId,
    needed_amount: it.neededAmount,
    unit: it.unit,
    packages: it.packages,
    estimated_price: it.estimatedPrice,
    aisle: it.aisle,
  }));
  for (const m of list.missing) {
    rows.push({
      household_id: householdId,
      menu_id: menuId,
      ingredient_id: m.ingredientId,
      custom_name: null,
      product_id: null,
      needed_amount: m.neededAmount,
      unit: m.unit,
      packages: null,
      estimated_price: null,
      aisle: aisleOf.get(m.ingredientId) ?? null,
    });
  }
  return rows;
}

/** Tachadas al final de su pasillo; dentro de cada grupo, por nombre. */
export function sortEntries(entries: ShoppingEntry[]): ShoppingEntry[] {
  return [...entries].sort(
    (a, b) =>
      aisleRank(a.aisle) - aisleRank(b.aisle) ||
      Number(a.checked) - Number(b.checked) ||
      a.name.localeCompare(b.name, 'es'),
  );
}

/** Une las filas con los nombres de ingredientes y productos. */
export function rowsToEntries(
  rows: ShoppingItemRow[],
  ingredients: Map<string, Ingredient>,
  products: Map<string, Product>,
): ShoppingEntry[] {
  return rows.map((r) => {
    const ingredient = r.ingredient_id ? ingredients.get(r.ingredient_id) : undefined;
    const product = r.product_id ? products.get(r.product_id) : undefined;
    const kind: ShoppingEntry['kind'] = r.custom_name ? 'custom' : r.product_id ? 'product' : 'missing';
    return {
      id: r.id,
      kind,
      ingredientId: r.ingredient_id,
      productId: r.product_id,
      name: r.custom_name ?? product?.name ?? ingredient?.name ?? 'Producto',
      forName: ingredient?.name ?? null,
      neededAmount: Number(r.needed_amount ?? 0),
      unit: r.unit ?? ingredient?.unit ?? 'g',
      packages: Number(r.packages ?? 0),
      packageAmount: product?.packageAmount ?? null,
      packageUnit: product?.packageUnit ?? null,
      price: Number(r.estimated_price ?? 0),
      aisle: normalizeAisle(r.aisle ?? ingredient?.aisle),
      checked: r.checked,
    };
  });
}

export type ShoppingSummary = {
  /** Suma de los precios de los productos (tachados o no). */
  total: number;
  /** Productos y cosas sueltas (no cuenta los recordatorios). */
  count: number;
  /** Importe de lo ya tachado ("en el carro"). */
  checkedTotal: number;
  /** Importe de lo que falta por tachar. */
  pendingTotal: number;
  /** Hay algo en la lista y todo está tachado. */
  allDone: boolean;
};

export function summarize(entries: ShoppingEntry[]): ShoppingSummary {
  const buyable = entries.filter((e) => e.kind !== 'missing');
  return {
    total: round2(buyable.reduce((sum, e) => sum + e.price, 0)),
    count: buyable.length,
    checkedTotal: round2(buyable.filter((e) => e.checked).reduce((sum, e) => sum + e.price, 0)),
    pendingTotal: round2(buyable.filter((e) => !e.checked).reduce((sum, e) => sum + e.price, 0)),
    allDone: buyable.length > 0 && buyable.every((e) => e.checked),
  };
}

export type SupermarketTotal = {
  id: string;
  slug: string;
  name: string;
  total: number;
  /** Ingredientes de la lista que ese súper no tiene (no suman en el total). */
  missing: number;
  /** El más barato entre los que tienen más cosas de la lista. */
  best: boolean;
};

/** Lo que costaría la misma lista (sin las cosas sueltas) en cada súper. Omite los que no tienen productos. */
export function compareTotals(
  entries: ShoppingEntry[],
  ingredients: Ingredient[],
  supermarkets: { id: string; slug: string; name: string; products: Product[] }[],
): SupermarketTotal[] {
  const staples = entries.flatMap((e) =>
    e.kind !== 'custom' && e.ingredientId ? [{ ingredientId: e.ingredientId, weeklyAmount: e.neededAmount }] : [],
  );
  const totals = supermarkets
    .filter((s) => s.products.length > 0)
    .map(({ id, slug, name, products }) => {
      const list = buildShoppingList({ assignments: [], recipes: [], people: [], pantry: [], ingredients, products, staples });
      return { id, slug, name, total: list.total, missing: list.missing.length };
    });
  const [first] = [...totals].sort((a, b) => a.missing - b.missing || a.total - b.total);
  return totals.map((t) => ({ ...t, best: t === first }));
}

/** Cantidad que entra en la despensa al comprar la línea (en la unidad del ingrediente). */
export function purchasedAmount(
  entry: Pick<ShoppingEntry, 'packages'>,
  product: Pick<Product, 'packageAmount' | 'packageUnit'>,
  ingredient: Pick<Ingredient, 'id' | 'unit' | 'gramsPerUnit'>,
): number {
  return applyPurchase([], entry, product, ingredient)[0]?.amount ?? 0;
}
