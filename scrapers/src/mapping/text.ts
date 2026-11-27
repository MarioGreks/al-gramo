/**
 * Utilidades de texto para el mapeo: minúsculas, sin tildes y sin signos.
 */

/** "Aceite de Oliva 0,4º" -> "aceite de oliva 0 4". */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const cache = new Map<string, RegExp>();

/**
 * Convierte un término de regla en una expresión sobre texto ya normalizado.
 *  - "lenteja"      -> palabra completa, admite plural (lentejas, lentejaes no)
 *  - "cocid*"       -> prefijo (cocido, cocida, cocidos...)
 *  - "sin lactosa"  -> frase de varias palabras
 */
function termRegExp(term: string): RegExp {
  let re = cache.get(term);
  if (re) return re;
  const norm = normalizeText(term.replace(/\*$/, ''));
  const body = escapeRegExp(norm).replace(/ /g, ' ');
  re = term.endsWith('*')
    ? new RegExp(`(^| )${body}[a-z0-9]*( |$)`)
    : new RegExp(`(^| )${body}(s|es)?( |$)`);
  cache.set(term, re);
  return re;
}

/**
 * ¿Aparece en `normalizedText` alguna de las alternativas de `entry`?
 * Las alternativas se separan con "|" (p. ej. "cocido*|cocida").
 */
export function matchesAny(normalizedText: string, entry: string): boolean {
  return entry.split('|').some((alt) => termRegExp(alt.trim()).test(normalizedText));
}
