/**
 * Textos amables de cantidades por unidades ("½ limón", "4½ dientes de ajo").
 * Funciones puras sin React Native, compartidas por la receta y la lista de la compra.
 */

/** Plural sencillo de una palabra: vocal +s, consonante +es, "-ón" -> "-ones", "-z" -> "-ces". */
function pluralWord(word: string): string {
  if (!word || /s$/i.test(word)) return word;
  if (/ón$/i.test(word)) return `${word.slice(0, -2)}ones`;
  if (/z$/i.test(word)) return `${word.slice(0, -1)}ces`;
  return /[aeiouáéíóú]$/i.test(word) ? `${word}s` : `${word}es`;
}

/** Plural de un nombre: "huevo" -> "huevos", "diente de ajo" -> "dientes de ajo" (solo la primera palabra). */
export function pluralizeName(name: string): string {
  const [first, ...rest] = name.trim().split(/\s+/);
  return [pluralWord(first ?? ''), ...rest].join(' ');
}

/** Cantidad de unidades con el nombre: "½ limón", "1 diente de ajo", "2 huevos", "1 ½ limones". */
export function unitAmountLabel(amount: number, name: string): string {
  const halves = Math.max(1, Math.round(amount * 2));
  const whole = Math.floor(halves / 2);
  const number = whole === 0 ? '½' : halves % 2 ? `${whole} ½` : `${whole}`;
  const noun = name.trim().toLowerCase();
  return `${number} ${halves <= 2 ? noun : pluralizeName(noun)}`;
}

const QUARTERS = ['', '¼', '½', '¾'];

/** Cantidad al cuarto más cercano con fracciones amables: "¼", "1¼", "4½", "3". Nunca menos de ¼. */
export function quarterAmount(amount: number): string {
  const quarters = Math.max(1, Math.round(amount * 4));
  const whole = Math.floor(quarters / 4);
  const frac = QUARTERS[quarters % 4];
  return whole === 0 ? frac : `${whole}${frac}`;
}

/** Como unitAmountLabel pero al cuarto: "1¼ limones", "4½ dientes de ajo", "1 huevo", "¾ limón". */
export function unitQuantityLabel(amount: number, name: string): string {
  const quarters = Math.max(1, Math.round(amount * 4));
  const noun = name.trim().toLowerCase();
  return `${quarterAmount(amount)} ${quarters <= 4 ? noun : pluralizeName(noun)}`;
}
