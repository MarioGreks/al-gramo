import type { MealSlot } from '@/lib/planner';

/** Formulario de receta propia y su conversión a filas. Funciones puras (sin Supabase). */
export type OwnRecipeForm = {
  title: string;
  category: string;
  prepMinutes: number | null;
  mealSlots: MealSlot[];
  /** Las cantidades de `ingredients` son para estas personas. */
  servings: number;
  ingredients: { ingredientId: string; amount: number }[];
  /** Ingredientes escritos a mano (solo se muestran). */
  extras: string[];
  steps: string[];
};

/** Cantidad por ración de cada ingrediente del catálogo; si se repite uno, suma. */
export function toPerServing(form: Pick<OwnRecipeForm, 'servings' | 'ingredients'>) {
  const sums = new Map<string, number>();
  for (const i of form.ingredients) sums.set(i.ingredientId, (sums.get(i.ingredientId) ?? 0) + i.amount);
  return [...sums].map(([ingredientId, total]) => ({ ingredientId, gramsPerServing: total / form.servings }));
}

/** Mensaje amable si el formulario no vale, o null si está bien. */
export function validateRecipeForm(form: OwnRecipeForm): string | null {
  if (!form.title.trim()) return 'Escribe el nombre de la receta.';
  if (form.mealSlots.length === 0) return 'Elige si es para el desayuno, la comida o la cena.';
  if (!Number.isInteger(form.servings) || form.servings < 1) return 'Indica para cuántas personas es.';
  if (form.ingredients.length + form.extras.filter((e) => e.trim()).length === 0) {
    return 'Añade al menos un ingrediente.';
  }
  if (form.ingredients.some((i) => !(i.amount > 0))) return 'Todos los ingredientes necesitan una cantidad.';
  return null;
}
