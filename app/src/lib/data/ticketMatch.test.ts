import { describe, expect, it } from 'vitest';

import { ing } from '@/lib/planner/fixtures';

import type { ShoppingEntry } from './shoppingRows';
import { alreadyStored, findSupermarket, matchTicket, purchaseDate, receiptLines, receiptPlan, ticketQuantity, ticketTotal, type RawTicketLine, type TicketProduct } from './ticketMatch';

const leche = ing('leche', { unit: 'ml' });
const patata = ing('patata');
const platano = ing('platano');
const huevo = ing('huevo', { unit: 'ud', gramsPerUnit: 60 });
const pan = ing('pan');
const arroz = ing('arroz');
const ingredients = [leche, patata, platano, huevo, pan, arroz];

const product = (name: string, ingredientId: string | null, price: number, packageAmount: number, packageUnit: 'g' | 'ml' | 'ud' = 'g'): TicketProduct => ({
  id: name,
  name,
  ingredientId,
  price,
  packageAmount,
  packageUnit,
  unitPrice: packageUnit === 'ud' ? price / packageAmount : (price / packageAmount) * 1000,
});

// Nombres y precios reales del catálogo.
const products = [
  product('Leche semidesnatada Hacendado', leche.id, 4.98, 6000, 'ml'),
  product('Leche entera Hacendado', leche.id, 5.52, 6000, 'ml'),
  product('Huevos grandes L', huevo.id, 3.05, 12, 'ud'),
  product('Plátano de Canarias IGP', platano.id, 0.39, 160),
  product('Patatas fritas clásicas Hacendado', null, 1.25, 150),
  product('Croissant de mantequilla', null, 0.55, 50),
  product('Bebida energética Monster Energy', null, 1.39, 500, 'ml'),
  product('Helado bombón almendrado Hacendado sabor vainilla', null, 3.3, 336),
  product('Arroz redondo Hacendado', arroz.id, 1.15, 1000),
  product('Arroz bomba Hacendado', arroz.id, 3.2, 1000),
];

const line = (text: string, over: Partial<RawTicketLine> = {}): RawTicketLine => ({
  text, quantity: 1, kg: 0, unitPrice: 0, price: 1, ...over,
});
const match = (l: RawTicketLine) => matchTicket([l], products, ingredients)[0];

describe('emparejar líneas del ticket', () => {
  it('entiende abreviaturas y multiplica por las unidades', () => {
    const r = match(line('LECHE SEMI', { quantity: 2, unitPrice: 4.98, price: 9.96 }));
    expect(r).toMatchObject({ amount: 12000, toPantry: true });
    expect(r.product?.name).toBe('Leche semidesnatada Hacendado');
    expect(match(line('HUEVOS GRANDES L', { unitPrice: 3.05, price: 3.05 }))).toMatchObject({ amount: 12, toPantry: true });
  });

  it('a peso usa los kilos del ticket, no el envase', () => {
    const r = match(line('PLATANO', { kg: 0.486, unitPrice: 2.44, price: 1.19 }));
    expect(r).toMatchObject({ amount: 486, toPantry: true, ingredient: platano });
  });

  it('los consumibles solo cuentan en el gasto', () => {
    const lines = [
      line('PATATAS FRITAS', { price: 1.25 }),
      line('CROISSANT', { quantity: 2, price: 1.1 }),
      line('MONSTER ENERGY', { price: 1.39 }),
      line('HELADO VAINILLA', { price: 3.3 }),
      line('PAPEL HIGIENICO', { price: 4 }),
    ];
    expect(matchTicket(lines, products, ingredients).map((r) => r.toPantry)).toEqual([false, false, false, false, false]);
  });

  it('sin producto claro solo cuenta en el gasto', () => {
    expect(match(line('BARRA RUSTICA'))).toMatchObject({ product: null, ingredient: null, amount: 0, toPantry: false });
  });
});

describe('guardar el ticket', () => {
  const entry = (id: string, ingredientId: string | null, over: Partial<ShoppingEntry> = {}) =>
    ({ id, ingredientId, kind: 'product', checked: false, ...over }) as ShoppingEntry;
  const milk = match(line('LECHE SEMI', { unitPrice: 4.98, price: 4.98 }));

  it('suma a la nevera y marca solo lo que coincide y está sin marcar', () => {
    const entries = [
      entry('1', leche.id),
      entry('2', leche.id, { checked: true }),
      entry('3', leche.id, { kind: 'missing' }),
      entry('4', arroz.id),
      entry('5', null, { kind: 'custom' }),
    ];
    expect(receiptPlan([milk], entries)).toEqual({
      deltas: [{ ingredientId: leche.id, delta: 6000, unit: 'ml' }],
      itemIds: ['1', '3'],
    });
  });

  it('una línea sin cantidad no suma ni marca', () => {
    expect(receiptPlan([match(line('BARRA RUSTICA'))], [entry('1', pan.id)])).toEqual({ deltas: [], itemIds: [] });
  });

  it('lo ya marcado en la lista no se cuenta otra vez, salvo un recordatorio, que nunca sumó', () => {
    expect(alreadyStored(milk, [entry('1', leche.id, { checked: true })])).toBe(true);
    expect(alreadyStored(milk, [entry('1', leche.id), entry('2', arroz.id, { checked: true })])).toBe(false);
    expect(alreadyStored(milk, [entry('1', leche.id, { checked: true, kind: 'missing' })])).toBe(false);
  });

  it('total impreso o suma de las líneas', () => {
    expect(ticketTotal({ total: 9.5, lines: [{ price: 1 }] })).toBe(9.5);
    expect(ticketTotal({ total: 0, lines: [{ price: 0.1 }, { price: 0.2 }] })).toBe(0.3);
  });

  it('una fecha ilegible, imposible o futura pasa a ser hoy', () => {
    expect(purchaseDate('2026-12-20', '2026-12-22')).toBe('2026-12-20');
    for (const d of [null, '2026-02-31', '2062-12-20']) expect(purchaseDate(d, '2026-12-22')).toBe('2026-12-22');
  });
});

it('reconoce el súper por el nombre de la tienda', () => {
  const list = [{ slug: 'mercadona' }, { slug: 'dia' }];
  expect(findSupermarket('MERCADONA, S.A.', list)).toBe(list[0]);
  expect(findSupermarket('Mediamarkt', list)).toBeNull();
});

it('explica la cantidad de la línea', () => {
  expect(ticketQuantity(line('x'))).toBe('1 unidad');
  expect(ticketQuantity(line('x', { quantity: 2, unitPrice: 1.2, price: 2.4 }))).toBe('2 × 1,20 €');
  expect(ticketQuantity(line('x', { kg: 0.486, unitPrice: 2.44, price: 1.19 }))).toBe('0,486 kg × 2,44 €/kg');
  expect(ticketQuantity(line('x', { quantity: 2, unitPrice: 1.2, price: 2 }))).toBe('2 × 1,20 €, con descuento');
});

it('guarda todas las líneas con el nombre y lo pagado del ticket, no los del catálogo', () => {
  const lines = matchTicket(
    [line('LECHE SEMI', { quantity: 2, unitPrice: 4.5, price: 9 }), line('BOLSA', { price: 0.15 })],
    products,
    ingredients,
  );
  expect(receiptLines(lines)).toEqual([
    { name: 'LECHE SEMI', quantity: 2, kg: 0, unitPrice: 4.5, price: 9 },
    { name: 'BOLSA', quantity: 1, kg: 0, unitPrice: 0, price: 0.15 },
  ]);
});
