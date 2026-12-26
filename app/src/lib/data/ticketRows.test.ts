import { describe, expect, it } from 'vitest';

import { parseTicket } from './ticketParse';
import { ticketRows, type OcrWord } from './ticketRows';

// Ticket inventado: nombre a la izquierda y precios en su columna, separados por «|».
const TICKET = [
  'MERCADONA, S.A.',
  '18/12/2026 19:32',
  '1 LECHE SEMI|4,98',
  '2 PATATAS FRITAS|1,25 2,50',
  '1 PLATANO',
  '0,486 kg 2,44 €/kg|1,19',
  'TOTAL (€)|8,67',
];
const PRINTED = TICKET.map((row) => row.replace('|', ' '));

/** Lo que daría el lector: una línea por columna, primero todos los nombres y luego los precios, girado `degrees`. */
function photo(degrees: number): OcrWord[][] {
  const angle = (degrees * Math.PI) / 180;
  const column = (index: number, left: number) =>
    TICKET.flatMap((row, i) => {
      let x = left;
      const words = (row.split('|')[index] ?? '').split(' ').filter(Boolean).map((text) => {
        const width = text.length * 16;
        const cx = x + width / 2;
        const cy = 100 + i * 36;
        x += width + 16;
        return {
          text,
          x: Math.round(cx * Math.cos(angle) - cy * Math.sin(angle) - width / 2),
          y: Math.round(cx * Math.sin(angle) + cy * Math.cos(angle) - 15 + (text.length % 3)),
          width,
          height: 30,
        };
      });
      return words.length ? [words] : [];
    });
  return [...column(0, 40), ...column(1, 700)];
}

describe('juntar las palabras de la foto en filas', () => {
  it.each([0, 6, -6])('une cada nombre con su precio con la foto girada %i grados', (degrees) => {
    expect(ticketRows(photo(degrees))).toEqual(PRINTED);
  });

  it('la compra sale igual que con el texto impreso', () => {
    const parsed = parseTicket(ticketRows(photo(4)));
    expect(parsed).toEqual(parseTicket(PRINTED));
    expect(parsed).toMatchObject({ date: '2026-12-18', total: 8.67 });
    expect(parsed.lines.map((l) => l.price)).toEqual([4.98, 2.5, 1.19]);
  });

  it('sin texto no hay filas', () => {
    expect(ticketRows([])).toEqual([]);
  });
});
