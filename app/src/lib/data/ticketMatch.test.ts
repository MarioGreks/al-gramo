import { describe, expect, it } from 'vitest';

import { ing } from '@/lib/planner/fixtures';

import { findSupermarket, matchTicket, ticketQuantity, type RawTicketLine, type TicketProduct } from './ticketMatch';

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
  text, slug: null, quantity: 1, kg: 0, unitPrice: 0, price: 1, ...over,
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

  it('los consumibles solo cuentan en el gasto, aunque la IA proponga un ingrediente', () => {
    const lines = [
      line('PATATAS FRITAS', { slug: 'patata', price: 1.25 }),
      line('CROISSANT', { slug: 'pan', quantity: 2, price: 1.1 }),
      line('MONSTER ENERGY', { price: 1.39 }),
      line('HELADO VAINILLA', { price: 3.3 }),
      line('PAPEL HIGIENICO', { price: 4 }),
    ];
    expect(matchTicket(lines, products, ingredients).map((r) => r.toPantry)).toEqual([false, false, false, false, false]);
  });

  it('sin producto claro usa la pista de la IA y el envase de precio más parecido', () => {
    const r = match(line('GRANO CORTO SOS', { slug: 'arroz', price: 3 }));
    expect(r).toMatchObject({ product: null, ingredient: arroz, amount: 1000, toPantry: true });
  });

  it('sin saber la cantidad no va a la nevera', () => {
    expect(match(line('BARRA RUSTICA', { slug: 'pan' }))).toMatchObject({ ingredient: pan, amount: 0, toPantry: false });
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
  expect(ticketQuantity(line('x', { kg: 0.486, unitPrice: 2.44 }))).toBe('0,486 kg × 2,44 €/kg');
});
