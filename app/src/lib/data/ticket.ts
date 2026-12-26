import { recognizeText } from 'expo-mlkit-ocr';

import { supabase } from '@/lib/supabase';

import { loadCatalog } from './catalog';
import { fetchAll } from './fetchAll';
import { explainFunctionError } from './photo';
import { findSupermarket, matchTicket, type TicketLine, type TicketProduct } from './ticketMatch';
import { parseTicket } from './ticketParse';
import { ticketRows } from './ticketRows';

export type Ticket = {
  store: string;
  /** 'YYYY-MM-DD', o null si no se lee. */
  date: string | null;
  total: number;
  lines: TicketLine[];
};

/** Mensaje cuando la función desplegada es anterior a la lectura de tickets. */
const TICKET_NOT_UPDATED = 'Para leer tickets hay que actualizar la función. Mira docs/FOTO-NEVERA.md';

/** Todos los productos a la venta de un súper, también los que no tienen ingrediente (consumibles). */
async function loadTicketProducts(supermarketId: string): Promise<TicketProduct[]> {
  const rows = await fetchAll((from, to) =>
    supabase
      .from('products')
      .select('id, name, ingredient_id, price, unit_price, package_amount, package_unit')
      .eq('supermarket_id', supermarketId)
      .eq('is_active', true)
      .order('id')
      .range(from, to),
  );
  return rows.flatMap((r) =>
    r.price && r.package_amount && r.package_unit
      ? [
          {
            id: r.id,
            name: r.name,
            ingredientId: r.ingredient_id,
            price: Number(r.price),
            unitPrice: Number(r.unit_price ?? 0),
            packageAmount: Number(r.package_amount),
            packageUnit: r.package_unit,
          },
        ]
      : [],
  );
}

/** Lee la foto de un ticket en el propio móvil, sin enviarla. Lanza Error en español. */
export async function readTicketOnPhone(uri: string): Promise<Ticket> {
  const { blocks } = await recognizeText(uri).catch(() => {
    throw new Error('El móvil no ha podido leer la foto. Prueba con otra.');
  });
  const lines = blocks.flatMap((b) =>
    b.lines.map((l) => l.elements.map(({ text, boundingBox }) => ({ text, ...boundingBox }))),
  );
  return toTicket(ticketRows(lines));
}

/** Lee la foto de un ticket (JPEG en base64, sin prefijo) con Gemini, que solo la pasa a texto. Lanza Error en español. */
export async function readTicketWithGemini(base64: string): Promise<Ticket> {
  const { data, error } = await supabase.functions.invoke('identificar-nevera', {
    body: { image: base64, ticket: true },
  });
  if (error) throw new Error(await explainFunctionError(error));
  if (!Array.isArray(data?.rows)) throw new Error(TICKET_NOT_UPDATED);

  return toTicket((data.rows as unknown[]).map(String));
}

/**
 * `parseTicket` saca la compra de las filas y sus líneas se emparejan con el catálogo del súper
 * (o con el de Mercadona si es una tienda sin catálogo).
 */
async function toTicket(rows: string[]): Promise<Ticket> {
  const parsed = parseTicket(rows);
  const { ingredients } = await loadCatalog();
  const { data: supermarkets, error: smError } = await supabase.from('supermarkets').select('*');
  if (smError) throw new Error(smError.message);
  // El nombre no siempre es la primera fila: se busca en la cabecera.
  const known = findSupermarket(rows.slice(0, 8).join(' '), supermarkets);
  let products = known ? await loadTicketProducts(known.id) : [];
  if (products.length === 0) {
    const mercadona = supermarkets.find((s) => s.slug === 'mercadona');
    if (mercadona) products = await loadTicketProducts(mercadona.id);
  }
  return {
    ...parsed,
    store: known?.name ?? parsed.store,
    lines: matchTicket(parsed.lines, products, ingredients),
  };
}
