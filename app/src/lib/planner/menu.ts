import { applyCooking } from './pantry';
import { totalPortions } from './shopping';
import { resolveProductIngredient } from './substitutes';
import type {
  Ingredient,
  MealSlotPlan,
  MenuAssignment,
  PantryItem,
  Person,
  Product,
  Recipe,
  SubstituteMap,
} from './types';
import { convertAmount } from './units';

/**
 * Puntuación de una receta para un hueco (mayor = mejor):
 *
 *   score = W_PANTRY × pantryScore          (0..2 aprox.; sobras pesan el doble)
 *         + W_COST   × (1 − costNorm)       (0 = la más cara, 1 = la más barata)
 *         − P_CONSECUTIVE si hay otra receta de la misma categoría el mismo día o ±1 día
 *         − P_RECENT      si estaba en recentRecipeIds (semanas anteriores)
 *         − P_OVER_LIMIT  si la categoría ya tiene 2 en la semana (solo ocurre si no hay alternativa)
 *         + W_JITTER × rng()                (desempate y variación determinista por semilla)
 */
export const SCORE = {
  W_PANTRY: 30,
  W_COST: 10,
  P_CONSECUTIVE: 15,
  P_RECENT: 20,
  P_OVER_LIMIT: 40,
  W_JITTER: 6,
} as const;

export const MAX_PER_CATEGORY = 2;

/** Tiempo máximo de preparación en minutos (null o ausente = sin límite). */
export type PrepFilters = {
  /** Lunes a viernes. */
  maxPrepWeekday?: number | null;
  /** Sábado y domingo. */
  maxPrepWeekend?: number | null;
};

export const RELAXED_TIME_REASON = 'No había recetas tan rápidas';

/** Sábado o domingo (fecha 'YYYY-MM-DD'). */
export function isWeekendDate(date: string): boolean {
  const day = new Date(date + 'T00:00:00Z').getUTCDay();
  return day === 0 || day === 6;
}

/** Máximo de minutos aplicable a una fecha, o null si no hay límite. */
export function maxPrepFor(date: string, filters?: PrepFilters): number | null {
  const max = isWeekendDate(date) ? filters?.maxPrepWeekend : filters?.maxPrepWeekday;
  return max != null && max > 0 ? max : null;
}

/** True si la receta supera el límite de ese día. Sin tiempo conocido nunca se descarta. */
export function tooSlow(recipe: Recipe, date: string, filters?: PrepFilters): boolean {
  const max = maxPrepFor(date, filters);
  return max !== null && recipe.prepMinutes != null && recipe.prepMinutes > max;
}

export type MenuContext = {
  recipes: Recipe[];
  ingredients: Ingredient[];
  people: Person[];
  pantry: PantryItem[];
  products: Product[];
  /** Recetas de semanas anteriores (se penalizan). */
  recentRecipeIds: string[];
  substitutes?: SubstituteMap;
  /** Tiempo máximo de preparación entre semana y en fin de semana. */
  filters?: PrepFilters;
  /** Semilla del desempate: misma semilla y mismos datos → mismo menú. */
  seed: number | string;
};

export type GenerateMenuInput = MenuContext & { slots: MealSlotPlan[] };

/** PRNG mulberry32 con semilla numérica o de texto. */
export function createRng(seed: number | string): () => number {
  let h = 1779033703 ^ String(seed).length;
  for (const ch of String(seed)) {
    h = Math.imul(h ^ ch.charCodeAt(0), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- validez

/** Alérgenos de una receta: unión de los de sus ingredientes no opcionales. */
export function recipeAllergens(recipe: Recipe, ingById: Map<string, Ingredient>): Set<string> {
  const set = new Set<string>();
  for (const ri of recipe.ingredients) {
    if (ri.optional) continue;
    for (const a of ingById.get(ri.ingredientId)?.allergens ?? []) set.add(a);
  }
  return set;
}

/** Motivo por el que la receta no vale para el hueco, o null si vale. */
function invalidReason(
  recipe: Recipe,
  slot: MealSlotPlan,
  attendees: Person[],
  ingById: Map<string, Ingredient>,
): string | null {
  if (!recipe.mealSlots.includes(slot.slot)) return 'slot';
  const allergens = recipeAllergens(recipe, ingById);
  for (const p of attendees) {
    if (p.allergens.some((a) => allergens.has(a))) return 'alergeno';
    const disliked = new Set(p.dislikedIngredientIds);
    if (recipe.ingredients.some((ri) => !ri.optional && disliked.has(ri.ingredientId))) return 'gusto';
  }
  return null;
}

// ---------------------------------------------------------------- coste

/** Coste por ración de cada receta (€), con el producto más barato de cada ingrediente. */
function costPerServingMap(ctx: MenuContext): Map<string, number> {
  const ingById = new Map(ctx.ingredients.map((i) => [i.id, i]));
  const catalog = { ingredients: ctx.ingredients, products: ctx.products, substitutes: ctx.substitutes };

  // € por unidad del ingrediente, o null si no hay producto utilizable.
  const unitCost = new Map<string, number | null>();
  const costOf = (ingredientId: string): number | null => {
    if (unitCost.has(ingredientId)) return unitCost.get(ingredientId)!;
    let result: number | null = null;
    const ing = ingById.get(ingredientId);
    const target = ing ? resolveProductIngredient(ingredientId, catalog) : null;
    if (ing && target) {
      // € por 1 unidad del ingrediente original = (1 ud original → unidad del sustituto) × coste del sustituto
      const toTarget = convertAmount(1, ing.unit, target.unit, ing.gramsPerUnit ?? target.gramsPerUnit);
      for (const p of ctx.products) {
        if (p.ingredientId !== target.id) continue;
        const toProduct = convertAmount(1, target.unit, p.packageUnit, target.gramsPerUnit);
        if (!toProduct || !toTarget) continue;
        // unitPrice es €/kg, €/l o €/ud
        const perBase = p.packageUnit === 'ud' ? p.unitPrice : p.unitPrice / 1000;
        const c = toTarget.value * toProduct.value * perBase;
        if (result === null || c < result) result = c;
      }
    }
    unitCost.set(ingredientId, result);
    return result;
  };

  const out = new Map<string, number>();
  for (const r of ctx.recipes) {
    const lines = r.ingredients.filter((ri) => !ri.optional);
    const priced = lines.map((ri) => {
      const c = costOf(ri.ingredientId);
      return c === null ? null : c * ri.amountPerServing;
    });
    const known = priced.filter((c): c is number => c !== null);
    const neutral = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 0;
    out.set(r.id, priced.reduce<number>((sum, c) => sum + (c ?? neutral), 0));
  }
  return out;
}

// ---------------------------------------------------------------- puntuación

type State = {
  /** Asignaciones ya decididas, por índice de hueco. */
  chosen: Map<number, Recipe>;
};

function dayDiff(a: string, b: string): number {
  return Math.abs(Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000;
}

function pantryScore(recipe: Recipe, portions: number, pantry: PantryItem[]): number {
  const lines = recipe.ingredients.filter((ri) => !ri.optional);
  if (lines.length === 0) return 0;
  let sum = 0;
  for (const ri of lines) {
    const have = pantry.find((p) => p.ingredientId === ri.ingredientId);
    if (!have || have.amount <= 0) continue;
    const need = ri.amountPerServing * Math.max(portions, 1);
    sum += Math.min(1, have.amount / need) * (have.isLeftover ? 2 : 1);
  }
  return sum / lines.length;
}

type Scored = { recipe: Recipe; score: number };

/** Puntúa las recetas válidas y no usadas para el hueco `index`, de mejor a peor. */
function rankCandidates(
  index: number,
  slots: MealSlotPlan[],
  state: State,
  ctx: MenuContext,
  helpers: {
    ingById: Map<string, Ingredient>;
    costs: Map<string, number>;
    costMin: number;
    costMax: number;
    pantry: PantryItem[];
    rng: () => number;
  },
  exclude?: Set<string>,
  /** Ignora el filtro de tiempo y ordena de la más rápida a la más lenta (hueco sin recetas rápidas). */
  relaxTime = false,
): { ranked: Scored[]; validCount: number } {
  const slot = slots[index];
  const attendees = slot.attendeeIds
    .map((id) => ctx.people.find((p) => p.id === id))
    .filter((p): p is Person => !!p);
  const portions = totalPortions(slot.attendeeIds, ctx.people);
  const usedIds = new Set([...state.chosen.values()].map((r) => r.id));
  const recent = new Set(ctx.recentRecipeIds);

  const valid = ctx.recipes.filter((r) => invalidReason(r, slot, attendees, helpers.ingById) === null);
  const free = valid.filter(
    (r) => !usedIds.has(r.id) && !exclude?.has(r.id) && (relaxTime || !tooSlow(r, slot.date, ctx.filters)),
  );

  const categoryCount = new Map<string, number>();
  for (const r of state.chosen.values()) {
    if (r.category) categoryCount.set(r.category, (categoryCount.get(r.category) ?? 0) + 1);
  }
  const underLimit = free.filter((r) => !r.category || (categoryCount.get(r.category) ?? 0) < MAX_PER_CATEGORY);
  const pool = underLimit.length > 0 ? underLimit : free;

  const span = helpers.costMax - helpers.costMin;
  const ranked = pool.map((recipe) => {
    let score = SCORE.W_PANTRY * pantryScore(recipe, portions, helpers.pantry);
    const costNorm = span > 0 ? ((helpers.costs.get(recipe.id) ?? helpers.costMin) - helpers.costMin) / span : 0;
    score += SCORE.W_COST * (1 - costNorm);
    if (recent.has(recipe.id)) score -= SCORE.P_RECENT;
    if (recipe.category) {
      const adjacent = [...state.chosen.entries()].some(
        ([i, r]) => r.category === recipe.category && dayDiff(slots[i].date, slot.date) <= 1,
      );
      if (adjacent) score -= SCORE.P_CONSECUTIVE;
      if ((categoryCount.get(recipe.category) ?? 0) >= MAX_PER_CATEGORY) score -= SCORE.P_OVER_LIMIT;
    }
    score += SCORE.W_JITTER * helpers.rng();
    return { recipe, score };
  });
  ranked.sort(
    (a, b) =>
      (relaxTime ? (a.recipe.prepMinutes ?? Infinity) - (b.recipe.prepMinutes ?? Infinity) || 0 : 0) ||
      b.score - a.score ||
      a.recipe.id.localeCompare(b.recipe.id),
  );
  return { ranked, validCount: valid.length };
}

function makeHelpers(ctx: MenuContext) {
  const costs = costPerServingMap(ctx);
  const values = [...costs.values()];
  return {
    ingById: new Map(ctx.ingredients.map((i) => [i.id, i])),
    costs,
    costMin: values.length ? Math.min(...values) : 0,
    costMax: values.length ? Math.max(...values) : 0,
  };
}

// ---------------------------------------------------------------- API

/**
 * Genera el menú de la semana de forma voraz: los huecos con menos recetas válidas primero,
 * cada uno con la mejor puntuación. La despensa se va gastando virtualmente con lo ya elegido.
 * Devuelve una asignación por hueco, en el mismo orden que `slots`; si un hueco no tiene
 * ninguna receta válida, recipeId es null y `reason` explica por qué.
 */
export function generateWeekMenu(input: GenerateMenuInput): MenuAssignment[] {
  const { slots } = input;
  const base = makeHelpers(input);
  const rng = createRng(input.seed);
  const state: State = { chosen: new Map() };
  let pantry = input.pantry;

  const validCounts = slots.map((s, i) => {
    const attendees = s.attendeeIds
      .map((id) => input.people.find((p) => p.id === id))
      .filter((p): p is Person => !!p);
    return input.recipes.filter((r) => invalidReason(r, s, attendees, base.ingById) === null).length;
  });
  const order = slots
    .map((_, i) => i)
    .sort(
      (a, b) =>
        validCounts[a] - validCounts[b] ||
        slots[a].date.localeCompare(slots[b].date) ||
        slots[a].slot.localeCompare(slots[b].slot) ||
        a - b,
    );

  const reasons = new Map<number, string>();
  for (const index of order) {
    const helpers = { ...base, pantry, rng };
    const first = rankCandidates(index, slots, state, input, helpers);
    const validCount = first.validCount;
    let ranked = first.ranked;
    if (ranked.length === 0 && validCount > 0 && maxPrepFor(slots[index].date, input.filters) !== null) {
      // Solo el tiempo lo impide: se relaja para este hueco y se elige la más rápida.
      ranked = rankCandidates(index, slots, state, input, helpers, undefined, true).ranked;
      if (ranked.length > 0) reasons.set(index, RELAXED_TIME_REASON);
    }
    if (ranked.length === 0) {
      reasons.set(
        index,
        validCount === 0
          ? 'Ninguna receta es compatible con los comensales (alérgenos, gustos) y esta comida.'
          : 'Ya se han usado todas las recetas compatibles esta semana.',
      );
      continue;
    }
    const best = ranked[0].recipe;
    state.chosen.set(index, best);
    pantry = applyCooking(pantry, best, slots[index].attendeeIds, input.people).pantry;
  }

  return slots.map((s, i) => {
    const recipe = state.chosen.get(i);
    return recipe
      ? {
          date: s.date,
          slot: s.slot,
          recipeId: recipe.id,
          attendeeIds: s.attendeeIds,
          ...(reasons.has(i) ? { reason: reasons.get(i) } : {}),
        }
      : { date: s.date, slot: s.slot, recipeId: null, attendeeIds: s.attendeeIds, reason: reasons.get(i) };
  });
}

/**
 * Las `n` mejores recetas válidas para cambiar el plato del hueco `slotIndex`, dado el menú actual.
 * Excluye las recetas ya usadas en otros huecos y la actual. La despensa se considera
 * tal cual (sin gastar lo de los demás huecos).
 */
export function suggestAlternatives(
  slotIndex: number,
  input: GenerateMenuInput & { assignments: MenuAssignment[] },
  n = 3,
  /** Elección a mano: tras las sugeridas, añade el resto de recetas que no chocan con alergias ni gustos. */
  includeAll = false,
): Recipe[] {
  const { slots, assignments, recipes } = input;
  if (slotIndex < 0 || slotIndex >= slots.length) return [];
  const state: State = { chosen: new Map() };
  assignments.forEach((a, i) => {
    if (i === slotIndex || !a.recipeId) return;
    const r = recipes.find((x) => x.id === a.recipeId);
    if (r) state.chosen.set(i, r);
  });
  const current = assignments[slotIndex]?.recipeId;
  const helpers = { ...makeHelpers(input), pantry: input.pantry, rng: createRng(`${input.seed}:${slotIndex}`) };
  const { ranked } = rankCandidates(slotIndex, slots, state, input, helpers, current ? new Set([current]) : undefined);
  const best = ranked.slice(0, n).map((s) => s.recipe);
  if (!includeAll) return best;
  const slot = slots[slotIndex];
  const attendees = slot.attendeeIds
    .map((id) => input.people.find((p) => p.id === id))
    .filter((p): p is Person => !!p);
  const seen = new Set(best.map((r) => r.id));
  const rest = recipes.filter(
    (r) => r.id !== current && !seen.has(r.id) && invalidReason(r, slot, attendees, helpers.ingById) === null,
  );
  return [...best, ...rest];
}
