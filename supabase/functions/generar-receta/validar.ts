// Validación de la receta que propone la IA. Sin nada de Deno: la prueba la ejecuta vitest en `app/`.

export type CatalogIngredient = {
  id: string;
  slug: string;
  name: string;
  unit: 'g' | 'ml' | 'ud';
  allergens: string[];
};

export type ProposedRecipe = {
  title: string;
  category: string;
  prepMinutes: number | null;
  mealSlots: string[];
  /** Cantidades totales para las raciones pedidas. */
  ingredients: { ingredientId: string; amount: number }[];
  steps: string[];
};

export const CATEGORIES = [
  'desayuno', 'legumbre', 'arroz', 'pasta', 'carne', 'pescado', 'huevo', 'verdura', 'sopa_crema', 'capricho', 'ensalada',
];
const SLOTS = ['desayuno', 'comida', 'cena'];
/** Tope por ración: por encima es un error de unidades, no una receta. */
const MAX_PER_SERVING = { g: 1000, ml: 1000, ud: 20 };

/** Minúsculas, sin acentos y sin plural, para que «huevo» y «Huevos» coincidan. */
const norm = (t: string) => {
  const words = t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z0-9]+/);
  const stem = (w: string) => (w.length > 3 ? w.replace(/s$/, '').replace(/e$/, '').replace(/z$/, 'c') : w);
  return ` ${words.filter(Boolean).map(stem).join(' ')} `;
};

export function isAllowed(i: CatalogIngredient, forbidden: string[]): boolean {
  return !i.allergens.some((a) => forbidden.includes(a));
}

/**
 * Nombre de un ingrediente prohibido que aparece escrito en el texto, o null. Antes se quitan los
 * permitidos, para que «leche de coco» no cuente como «leche».
 * shortcut: solo busca el nombre completo del catálogo («queso» no salta con «Queso rallado»);
 * añadir sinónimos por alérgeno si la IA se cuela en los pasos.
 */
function mentioned(text: string, catalog: CatalogIngredient[], forbidden: string[]): string | null {
  let rest = norm(text);
  const safe = catalog.filter((i) => isAllowed(i, forbidden)).map((i) => norm(i.name));
  for (const name of safe.sort((a, b) => b.length - a.length)) rest = rest.split(name).join(' | ');
  return catalog.find((i) => !isAllowed(i, forbidden) && rest.includes(norm(i.name)))?.name ?? null;
}

/**
 * Comprueba la respuesta entera: un solo ingrediente desconocido o con un alérgeno del hogar la
 * invalida (quitarlo dejaría los pasos sin sentido).
 */
export function validateProposal(
  raw: unknown,
  catalog: CatalogIngredient[],
  forbidden: string[],
  servings: number,
): { recipe: ProposedRecipe } | { error: string } {
  const bad = (error: string) => ({ error });
  const r = (raw ?? {}) as Record<string, unknown>;

  const title = typeof r.title === 'string' ? r.title.trim().slice(0, 80) : '';
  if (!title) return bad('La receta no tiene nombre.');
  if (typeof r.category !== 'string' || !CATEGORIES.includes(r.category)) return bad('El tipo de plato no es válido.');
  const mealSlots = SLOTS.filter((s) => Array.isArray(r.mealSlots) && r.mealSlots.includes(s));
  if (mealSlots.length === 0) return bad('No dice para qué comida es.');

  const bySlug = new Map(catalog.map((i) => [i.slug, i]));
  const sums = new Map<CatalogIngredient, number>();
  for (const v of Array.isArray(r.ingredients) ? r.ingredients : []) {
    const item = (v ?? {}) as { slug?: unknown; amount?: unknown };
    const ing = typeof item.slug === 'string' ? bySlug.get(item.slug) : undefined;
    if (!ing) return bad('Usa un ingrediente que no está en el catálogo.');
    if (!isAllowed(ing, forbidden)) return bad(`Llevaba ${ing.name}, que no podéis comer.`);
    if (typeof item.amount !== 'number' || !(item.amount > 0)) return bad(`Falta la cantidad de ${ing.name}.`);
    sums.set(ing, (sums.get(ing) ?? 0) + item.amount);
  }
  if (sums.size === 0) return bad('La receta no tiene ingredientes.');
  for (const [ing, amount] of sums) {
    if (amount > MAX_PER_SERVING[ing.unit] * servings) return bad(`La cantidad de ${ing.name} no tiene sentido.`);
  }

  const steps = (Array.isArray(r.steps) ? r.steps : [])
    .filter((s): s is string => typeof s === 'string' && s.trim() !== '')
    .slice(0, 20)
    .map((s) => s.trim().slice(0, 500));
  if (steps.length === 0) return bad('La receta no tiene pasos.');

  const word = mentioned([title, ...steps].join('. '), catalog, forbidden);
  if (word) return bad(`Mencionaba ${word}, que no podéis comer.`);

  const minutes = Math.round(Number(r.prepMinutes));
  return {
    recipe: {
      title,
      category: r.category,
      prepMinutes: minutes >= 1 && minutes <= 600 ? minutes : null,
      mealSlots,
      ingredients: [...sums].map(([i, amount]) => ({ ingredientId: i.id, amount: Math.round(amount * 100) / 100 })),
      steps,
    },
  };
}

/** Quita los nombres de las personas del hogar de lo que se envía a la IA. */
export function withoutNames(text: string, names: string[]): string {
  const words = new Set(names.flatMap((n) => norm(n).split(' ')).filter((w) => w.length > 1));
  return text.replace(/[\p{L}\p{N}]+/gu, (w) => (words.has(norm(w).trim()) ? '' : w)).replace(/\s+/g, ' ').trim();
}
