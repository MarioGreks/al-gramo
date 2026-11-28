/** Datos de prueba pequeños y anónimos para los tests del planificador. */
import type { Ingredient, Person, Product, Recipe, MealSlotPlan, AmountUnit } from './types';

export function ing(
  slug: string,
  opts: Partial<Omit<Ingredient, 'id' | 'slug'>> = {},
): Ingredient {
  return {
    id: `i-${slug}`,
    slug,
    name: opts.name ?? slug,
    unit: opts.unit ?? 'g',
    gramsPerUnit: opts.gramsPerUnit ?? null,
    allergens: opts.allergens ?? [],
    aisle: opts.aisle ?? 'despensa',
  };
}

export function prod(
  slug: string,
  packageAmount: number,
  packageUnit: AmountUnit,
  price: number,
  id = `p-${slug}-${packageAmount}`,
): Product {
  const base = packageUnit === 'ud' ? packageAmount : packageAmount / 1000;
  return {
    id,
    ingredientId: `i-${slug}`,
    name: `${slug} ${packageAmount}${packageUnit}`,
    packageAmount,
    packageUnit,
    price,
    unitPrice: Math.round((price / base) * 100) / 100,
  };
}

export function recipe(
  id: string,
  category: string,
  lines: (readonly [slug: string, amount: number] | readonly [slug: string, amount: number, optional: true])[],
  mealSlots: Recipe['mealSlots'] = ['comida', 'cena'],
): Recipe {
  return {
    id,
    title: id,
    category,
    mealSlots,
    ingredients: lines.map(([slug, amountPerServing, optional]) => ({
      ingredientId: `i-${slug}`,
      amountPerServing,
      optional: optional === true,
    })),
  };
}

export function person(id: string, opts: Partial<Omit<Person, 'id'>> = {}): Person {
  return {
    id,
    portionFactor: opts.portionFactor ?? 1,
    allergens: opts.allergens ?? [],
    dislikedIngredientIds: opts.dislikedIngredientIds ?? [],
  };
}

export function week(attendeeIds: string[], days = 7): MealSlotPlan[] {
  const out: MealSlotPlan[] = [];
  for (let d = 0; d < days; d++) {
    out.push({ date: dayStr(d), slot: 'comida', attendeeIds });
    out.push({ date: dayStr(d), slot: 'cena', attendeeIds });
  }
  return out;
}

function dayStr(offset: number): string {
  const d = new Date(Date.UTC(2026, 10, 30 + offset));
  return d.toISOString().slice(0, 10);
}
