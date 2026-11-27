import { PucheritoTalk } from '@/components/pucherito/PucheritoTalk';
import { staleItems, type NeveraItem } from '@/lib/data';
import { ojoNevera } from '@/lib/pucherito/frases';

/**
 * Consejo de Pucherito si algo lleva más de 7 días en la nevera (el recuento va junto al título).
 * No hay "Para gastar pronto" de sobras: la tabla pantry_items no guarda esa marca.
 */
export function NeveraHeader({ items }: { items: NeveraItem[] }) {
  const stale = staleItems(items);
  const advice = ojoNevera(stale.map((i) => i.name));
  return advice ? <PucheritoTalk text={advice} mood="worried" size={90} layout="row" animate={false} compact /> : null;
}
