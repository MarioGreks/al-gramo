import type { ReceiptLine } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';

import { toDateString } from './dates';
import { toPantryRows } from './pantry';
import type { ShoppingEntry } from './shoppingRows';
import type { Ticket } from './ticket';
import { purchaseDate, receiptLines, receiptPlan, type TicketLine } from './ticketMatch';

/** Error de Supabase en español, para el ticket repetido y para la base de datos sin actualizar. */
function fail(error: { code?: string; message: string } | null): void {
  if (!error) return;
  if (error.code === '23505') throw new Error('Este ticket ya está guardado: hay otro con la misma fecha y el mismo total.');
  // PGRST202 / PGRST205 / 42703: no existe la función / la tabla / la columna.
  if (error.code === 'PGRST202' || error.code === 'PGRST205' || error.code === '42703') {
    throw new Error('Para guardar tickets hay que actualizar la base de datos. Mira docs/CONFIGURAR-SUPABASE.md');
  }
  throw new Error(error.message);
}

/** Apunta el gasto en la semana, mete `stored` en la nevera y marca esos ingredientes en la lista (todo o nada). */
export async function saveReceipt(
  householdId: string,
  week: string,
  ticket: Pick<Ticket, 'store' | 'date' | 'lines'>,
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
    p_lines: receiptLines(ticket.lines),
  });
  fail(error);
}

export type ReceiptInfo = { id: string; weekStart: string; purchasedOn: string; store: string; total: number; lines: ReceiptLine[] };

/** Tickets de las semanas que empiezan entre `from` y `to` (incluidas), del más reciente al más antiguo. */
export async function loadReceipts(householdId: string, from: string, to: string): Promise<ReceiptInfo[]> {
  const { data, error } = await supabase
    .from('receipts')
    .select('id, week_start, purchased_on, store, total, lines')
    .eq('household_id', householdId)
    .gte('week_start', from)
    .lte('week_start', to)
    .order('purchased_on', { ascending: false })
    .order('created_at', { ascending: false });
  fail(error);
  return (data ?? []).map((r) => ({
    id: r.id,
    weekStart: r.week_start,
    purchasedOn: r.purchased_on,
    store: r.store,
    total: Number(r.total),
    lines: r.lines,
  }));
}

/** Borra el gasto; la nevera y la lista no cambian. */
export async function deleteReceipt(id: string): Promise<void> {
  const { error } = await supabase.from('receipts').delete().eq('id', id);
  fail(error);
}
