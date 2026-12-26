import { describe, expect, it } from 'vitest';

import { parseTicket, ticketGap } from './ticketParse';

const parse = (text: string) => parseTicket(text.split('\n'));
/** [nombre, unidades, kilos, precio unitario, importe] */
const short = (text: string) => parse(text).lines.map((l) => [l.text, l.quantity, l.kg, l.unitPrice, l.price]);

// Tickets inventados que siguen el formato impreso de cada tienda.
const MERCADONA = `MERCADONA, S.A. A-46103834
C/ MAYOR 1
28001 MADRID
TELÉFONO: 910000000
18/12/2026 19:32 OP: 123456
FACTURA SIMPLIFICADA: 1234-012-123456
Descripción P. Unit Importe
1 LECHE SEMI 4,98
2 PATATAS FRITAS 1,25 2,50
1 ACEITE 0,75 L 4,50
1 PLATANO
0,486 kg 2,44 €/kg 1,19
PESCADO
1 DORADA
0,512 kg 9,95 €/kg 5,09
TOTAL (€) 18,26
TARJETA BANCARIA 18,26
IVA BASE IMPONIBLE (€) CUOTA (€)
10% 16,60 1,66`;

const LIDL = `LIDL SUPERMERCADOS S.A.U.
Leche entera 0,89 x 2 1,78 A
Plátano 1,19 B
0,486 kg x 2,44 EUR/kg
Colgate Total 2,95 C
Promo Lidl Plus -0,50
Total 5,42
Tarjeta 5,42
18.12.26 19:32`;

const CARREFOUR = `CARREFOUR MARKET
ARROZ REDONDO 1 KG
3 x ( 1,15 ) 3,45
YOGUR NATURAL 1,20
SUBTOTAL 4,65
TOTAL ARTICULOS: 4
TOTAL A PAGAR
4,65`;

describe('sacar la compra del ticket', () => {
  it('Mercadona: columna de unidades y peso en la fila siguiente', () => {
    expect(short(MERCADONA)).toEqual([
      ['LECHE SEMI', 1, 0, 4.98, 4.98],
      ['PATATAS FRITAS', 2, 0, 1.25, 2.5],
      ['ACEITE 0,75 L', 1, 0, 4.5, 4.5],
      ['PLATANO', 1, 0.486, 2.44, 1.19],
      ['DORADA', 1, 0.512, 9.95, 5.09],
    ]);
    expect(parse(MERCADONA)).toMatchObject({ store: 'MERCADONA, S.A. A-46103834', date: '2026-12-18', total: 18.26 });
    expect(ticketGap(parse(MERCADONA))).toBe(0);
  });

  it('Lidl: letra del IVA, peso debajo del importe y descuento', () => {
    expect(short(LIDL)).toEqual([
      ['Leche entera', 2, 0, 0.89, 1.78],
      ['Plátano', 1, 0.486, 2.44, 1.19],
      ['Colgate Total', 1, 0, 2.95, 2.45],
    ]);
    expect(parse(LIDL)).toMatchObject({ date: '2026-12-18', total: 5.42 });
    expect(ticketGap(parse(LIDL))).toBe(0);
  });

  it('Carrefour: unidades en la fila siguiente y total partido en dos filas', () => {
    expect(short(CARREFOUR)).toEqual([
      ['ARROZ REDONDO 1 KG', 3, 0, 1.15, 3.45],
      ['YOGUR NATURAL', 1, 0, 1.2, 1.2],
    ]);
    expect(parse(CARREFOUR).total).toBe(4.65);
  });

  it('unidades en medio, espacios dentro de los números y precio suelto', () => {
    expect(short('LECHE 2 1,25 2,50\nPAN 1, 19 €\nHUEVOS L\n3 . 05')).toEqual([
      ['LECHE', 2, 0, 1.25, 2.5],
      ['PAN', 1, 0, 1.19, 1.19],
      ['HUEVOS L', 1, 0, 3.05, 3.05],
    ]);
  });

  it('un número del nombre no son unidades si las cuentas no cuadran', () => {
    expect(short('6 x 0,33 L COLA 3,50\n12 HUEVOS 3,05')).toEqual([
      ['6 x 0,33 L COLA', 1, 0, 3.5, 3.5],
      ['12 HUEVOS', 1, 0, 3.05, 3.05],
    ]);
  });

  it('quita la columna que numera las líneas, aunque alguna no se lea', () => {
    expect(short('1 1 LECHE ENTERA 0,58\n2 1 AGUA SIN GAS 0,62\n4 3 BARRA PAN 0,48 1,44\n5 1 COLA 4,81')).toEqual([
      ['LECHE ENTERA', 1, 0, 0.58, 0.58],
      ['AGUA SIN GAS', 1, 0, 0.62, 0.62],
      ['BARRA PAN', 3, 0, 0.48, 1.44],
      ['COLA', 1, 0, 4.81, 4.81],
    ]);
  });

  it('no confunde las unidades con números de línea', () => {
    expect(short('2 12 HUEVOS 3,00 6,00\n1 6 YOGURES 1,20\n2 4 FLANES 1,00 2,00').map((l) => l.slice(0, 2))).toEqual([
      ['12 HUEVOS', 2],
      ['6 YOGURES', 1],
      ['4 FLANES', 2],
    ]);
  });

  it('avisa si falta una línea y no inventa nada sin ticket', () => {
    expect(ticketGap(parse('LECHE 1,00\nTOTAL 3,50'))).toBe(2.5);
    expect(parse('hola\nuna nevera')).toMatchObject({ date: null, total: 0, lines: [] });
    expect(ticketGap(parse('LECHE 1,00'))).toBe(0);
  });
});
