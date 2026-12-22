import { supabase } from '@/lib/supabase';

import { toDateString } from './dates';
import { toPantryRows } from './pantry';
import type { ShoppingEntry } from './shoppingRows';
import type { Ticket } from './ticket';
import { purchaseDate, receiptPlan, type TicketLine } from './ticketMatch';

/** Error de Supabase en español, para el ticket repetido y para la base de datos sin actualizar. */
function fail(error: { code?: string; message: string } | null): void {
  if (!error) return;
  if (error.code === '23505') throw new Error('Este ticket ya está guardado: hay otro con la misma fecha y el mismo total.');
  // PGRST202 / PGRST205: no existe la función / la tabla.
  if (error.code === 'PGRST202' || error.code === 'PGRST205') {
    throw new Error('Para guardar tickets hay que actualizar la base de datos. Mira docs/CONFIGURAR-SUPABASE.md');
  }
  throw new Error(error.message);
}

/** Apunta el gasto en la semana, mete `stored` en la nevera y marca esos ingredientes en la lista (todo o nada). */
export async function saveReceipt(
  householdId: string,
  week: string,
  ticket: Pick<Ticket, 'store' | 'date'>,
  total: number,
  stored: TicketLine[],
  entries: ShoppingEntry[],
): Promise<void> {
  const { deltas, itemIds } = receiptPlan(stored, entries);
  const { error } = await supabase.rpc('save_receipt', {
    p_household: householdId,
    p_week: week,
    p_date: purchaseDate(ticket.date, toDateString(new Date())),
    p_store: ticket.store,
    p_total: total,
    p_pantry: toPantryRows(deltas),
    p_items: itemIds,
  });
  fail(error);
}
