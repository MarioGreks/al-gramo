import type { AmountUnit, Ingredient, PantryItem, Person, Recipe } from '@/lib/planner';
import { totalPortions } from '@/lib/planner';

export type IngredientLine = {
  ingredientId: string;
  name: string;
  optional: boolean;
  /** Cantidad total sin redondear, en la unidad del ingrediente. */
  amount: number;
  unit: AmountUnit;
  /** Texto amable: "250 g", "½ limón", "2 huevos", "una pizca"... */
  label: string;
  /** La despensa cubre la cantidad. */
  covered: boolean;
};

const FRACTIONS: Record<number, string> = { 0: '', 0.5: '½' };

/** Cantidad redondeada para leerla bien en la cocina. */
export function friendlyAmount(amount: number, unit: AmountUnit, isSpice: boolean): string {
  if (unit === 'ud') {
    const halves = Math.max(1, Math.round(amount * 2));
    const whole = Math.floor(halves / 2);
    const frac = FRACTIONS[(halves % 2) / 2];
    const number = whole === 0 ? frac : frac ? `${whole} ${frac}` : `${whole}`;
    return `${number} ${halves <= 2 ? 'ud' : 'uds'}`;
  }
  if (isSpice && unit === 'g' && amount < 3) return 'una pizca';
  const rounded = Math.max(5, Math.round(amount / 5) * 5);
  return unit === 'g' && rounded >= 1000
    ? `${String(rounded / 1000).replace('.', ',')} kg`
    : `${rounded} ${unit}`;
}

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

/** Líneas de ingredientes de la receta para los comensales indicados. */
export function buildIngredientLines(
  recipe: Recipe,
  attendeeIds: string[],
  people: Person[],
  ingredients: Ingredient[],
  pantry: PantryItem[],
): IngredientLine[] {
  const portions = totalPortions(attendeeIds, people);
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  const pantryById = new Map(pantry.map((p) => [p.ingredientId, p.amount]));
  return recipe.ingredients.flatMap((ri) => {
    const ing = byId.get(ri.ingredientId);
    if (!ing) return [];
    const amount = ri.amountPerServing * portions;
    const isSpice = ing.aisle === 'aceites_especias';
    return [
      {
        ingredientId: ing.id,
        name: ing.name,
        optional: ri.optional,
        amount,
        unit: ing.unit,
        label:
          ing.unit === 'ud' ? unitAmountLabel(amount, ing.name) : friendlyAmount(amount, ing.unit, isSpice),
        covered: amount > 0 && (pantryById.get(ing.id) ?? 0) >= amount,
      },
    ];
  });
}
