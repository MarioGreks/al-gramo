import { applyCooking } from './pantry';
import { mealParts, recipeAllergens } from './parts';
import { totalPortions } from './shopping';
import { productsByIngredient, resolveProductIngredient } from './substitutes';
import { isLeftovers, isSide } from './types';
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
 *   score = W_PANTRY × pantryScore          (0..1; W_PANTRY_FIRST si se pide aprovechar lo que hay en casa)
 *         + W_COST   × (1 − costNorm)       (0 = la más cara, 1 = la más barata)
 *         − P_CONSECUTIVE si hay otra receta de la misma categoría el mismo día o ±1 día
 *         − P_RECENT      si estaba en recentRecipeIds (semanas anteriores)
 *         − P_OVER_LIMIT  si la categoría ya tiene 2 en la semana (solo ocurre si no hay alternativa)
 *         + W_RATING × (media − 3)          (valoración 1..5 del hogar; sin valoración, 0)
 *         − P_ALT si la receta necesita alternativa para comensales con alérgenos
 *         + B_ALT_FAST (solo al elegir la alternativa) si prepMinutes ≤ 20
 *         − P_SIDE_REPEAT (solo guarniciones) si ya va 2 veces en la semana
 *         + W_JITTER × rng()                (desempate y variación determinista por semilla)
 */
export const SCORE = {
  W_PANTRY: 30,
  W_PANTRY_FIRST: 90,
  W_COST: 10,
  P_CONSECUTIVE: 15,
  P_RECENT: 20,
  P_OVER_LIMIT: 40,
  W_JITTER: 6,
  W_RATING: 5,
  P_ALT: 5,
  B_ALT_FAST: 4,
  P_SIDE_REPEAT: 15,
} as const;

export const MAX_PER_CATEGORY = 2;

/** Máximo de huecos por semana con plato alternativo para alérgicos. */
export const MAX_ALT_PER_WEEK = 4;

/** Tiempo máximo de preparación en minutos (null o ausente = sin límite). */
export type PrepFilters = {
  /** Lunes a viernes. */
  maxPrepWeekday?: number | null;
  /** Sábado y domingo. */
  maxPrepWeekend?: number | null;
};

/** Ajustes del hogar que cambian qué platos se eligen. */
export type MenuFilters = PrepFilters & {
  /** Aprovechar lo que hay en casa: la despensa pesa más que el precio y las valoraciones. */
  pantryFirst?: boolean;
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
  /** recipeId → valoración media 1..5 del hogar. */
  ratings?: Record<string, number>;
  substitutes?: SubstituteMap;
  /** Tiempo máximo de preparación y si se aprovecha lo que hay en casa. */
  filters?: MenuFilters;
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
  // Lo escrito a mano puede llevar cualquier alérgeno.
  if (recipe.hasExtras && attendees.some((p) => p.allergens.length > 0)) return 'extras';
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
      for (const p of productsByIngredient(ctx.products).get(target.id) ?? []) {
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
  /** Platos principales ya decididos, por índice de hueco. */
  chosen: Map<number, Recipe>;
  /** Alternativas para alérgicos, por índice de hueco. */
  alts: Map<number, { recipe: Recipe; attendeeIds: string[] }>;
  /** Guarniciones, por índice de hueco. */
  sides: Map<number, Recipe>;
};

const newState = (): State => ({ chosen: new Map(), alts: new Map(), sides: new Map() });

type Helpers = {
  ingById: Map<string, Ingredient>;
  costs: Map<string, number>;
  costMin: number;
  costMax: number;
  pantry: PantryItem[];
  rng: () => number;
};

function dayDiff(a: string, b: string): number {
  return Math.abs(Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000;
}

/** Parte de la receta (0..1) que ya está en la despensa. Con `ingById` no cuentan el aceite, la sal ni las especias. */
function pantryScore(recipe: Recipe, portions: number, pantry: PantryItem[], ingById?: Map<string, Ingredient>): number {
  const lines = recipe.ingredients.filter(
    (ri) => !ri.optional && ingById?.get(ri.ingredientId)?.aisle !== 'aceites_especias',
  );
  if (lines.length === 0) return 0;
  let sum = 0;
  for (const ri of lines) {
    const have = pantry.find((p) => p.ingredientId === ri.ingredientId);
    if (!have || have.amount <= 0) continue;
    const need = ri.amountPerServing * Math.max(portions, 1);
    sum += Math.min(1, have.amount / need);
  }
  return sum / lines.length;
}

/** Despensa + coste + valoración + recientes (sin jitter ni penalizaciones de estructura). */
function baseScore(recipe: Recipe, portions: number, ctx: MenuContext, h: Helpers): number {
  const span = h.costMax - h.costMin;
  const costNorm = span > 0 ? ((h.costs.get(recipe.id) ?? h.costMin) - h.costMin) / span : 0;
  const pantry = ctx.filters?.pantryFirst
    ? SCORE.W_PANTRY_FIRST * pantryScore(recipe, portions, h.pantry, h.ingById)
    : SCORE.W_PANTRY * pantryScore(recipe, portions, h.pantry);
  let score = pantry + SCORE.W_COST * (1 - costNorm);
  if (ctx.recentRecipeIds.includes(recipe.id)) score -= SCORE.P_RECENT;
  const rating = ctx.ratings?.[recipe.id];
  if (rating !== undefined) score += SCORE.W_RATING * (rating - 3);
  return score;
}

const peopleOf = (ids: string[], ctx: MenuContext): Person[] =>
  ids.map((id) => ctx.people.find((p) => p.id === id)).filter((p): p is Person => !!p);

/**
 * Si la receta choca SOLO por alérgenos con una minoría de comensales y los demás pueden comerla,
 * devuelve los ids de esos «alérgicos»; si no, null.
 */
function allergicSplit(
  recipe: Recipe,
  slot: MealSlotPlan,
  attendees: Person[],
  ingById: Map<string, Ingredient>,
): string[] | null {
  if (!recipe.mealSlots.includes(slot.slot)) return null;
  const allergens = recipeAllergens(recipe, ingById);
  const allergic = attendees.filter(
    (p) => p.allergens.length > 0 && (recipe.hasExtras || p.allergens.some((a) => allergens.has(a))),
  );
  const rest = attendees.filter((p) => !allergic.includes(p));
  if (allergic.length === 0 || rest.length < allergic.length) return null;
  const dislikes = (p: Person) =>
    recipe.ingredients.some((ri) => !ri.optional && p.dislikedIngredientIds.includes(ri.ingredientId));
  if (rest.some(dislikes)) return null;
  return allergic.map((p) => p.id);
}

type Scored = {
  recipe: Recipe;
  score: number;
  /** Quienes necesitarían alternativa (solo si la receta choca con sus alérgenos). */
  allergicIds?: string[];
};

/** Puntúa las recetas válidas y no usadas para el hueco `index`, de mejor a peor. */
function rankCandidates(
  index: number,
  slots: MealSlotPlan[],
  state: State,
  ctx: MenuContext,
  helpers: Helpers,
  exclude?: Set<string>,
  /** Ignora el filtro de tiempo y ordena de la más rápida a la más lenta (hueco sin recetas rápidas). */
  relaxTime = false,
  /** Admite recetas que necesitan alternativa para alérgicos (solo al generar el menú). */
  allowAlt = false,
): { ranked: Scored[]; validCount: number } {
  const slot = slots[index];
  const attendees = peopleOf(slot.attendeeIds, ctx);
  const portions = totalPortions(slot.attendeeIds, ctx.people);
  const usedIds = new Set([
    ...[...state.chosen.values()].map((r) => r.id),
    ...[...state.alts.values()].map((a) => a.recipe.id),
  ]);

  const mains = ctx.recipes.filter((r) => !isSide(r));
  const valid = mains.filter((r) => invalidReason(r, slot, attendees, helpers.ingById) === null);
  const usable = (r: Recipe) =>
    !usedIds.has(r.id) && !exclude?.has(r.id) && (relaxTime || !tooSlow(r, slot.date, ctx.filters));
  const free = valid.filter(usable);
  const altSplit = new Map<string, string[]>();
  if (allowAlt && state.alts.size < MAX_ALT_PER_WEEK) {
    for (const r of mains) {
      if (!usable(r) || free.includes(r)) continue;
      const split = allergicSplit(r, slot, attendees, helpers.ingById);
      if (split) altSplit.set(r.id, split);
    }
  }
  const all = [...free, ...mains.filter((r) => altSplit.has(r.id))];

  const categoryCount = new Map<string, number>();
  for (const r of state.chosen.values()) {
    if (r.category) categoryCount.set(r.category, (categoryCount.get(r.category) ?? 0) + 1);
  }
  const underLimit = all.filter((r) => !r.category || (categoryCount.get(r.category) ?? 0) < MAX_PER_CATEGORY);
  const pool = underLimit.length > 0 ? underLimit : all;

  const ranked: Scored[] = pool.map((recipe) => {
    let score = baseScore(recipe, portions, ctx, helpers);
    if (recipe.category) {
      const adjacent = [...state.chosen.entries()].some(
        ([i, r]) => r.category === recipe.category && dayDiff(slots[i].date, slot.date) <= 1,
      );
      if (adjacent) score -= SCORE.P_CONSECUTIVE;
      if ((categoryCount.get(recipe.category) ?? 0) >= MAX_PER_CATEGORY) score -= SCORE.P_OVER_LIMIT;
    }
    const allergicIds = altSplit.get(recipe.id);
    if (allergicIds) score -= SCORE.P_ALT;
    score += SCORE.W_JITTER * helpers.rng();
    return { recipe, score, ...(allergicIds ? { allergicIds } : {}) };
  });
  ranked.sort(
    (a, b) =>
      (relaxTime ? (a.recipe.prepMinutes ?? Infinity) - (b.recipe.prepMinutes ?? Infinity) || 0 : 0) ||
      b.score - a.score ||
      a.recipe.id.localeCompare(b.recipe.id),
  );
  return { ranked, validCount: valid.length };
}

/** Mejor receta (no guarnición) para los `allergicIds` del hueco, sin repetir las de la semana. */
function pickAlt(
  index: number,
  allergicIds: string[],
  main: Recipe,
  slots: MealSlotPlan[],
  state: State,
  ctx: MenuContext,
  helpers: Helpers,
): Recipe | null {
  const slot = slots[index];
  const people = peopleOf(allergicIds, ctx);
  const portions = totalPortions(allergicIds, ctx.people);
  const used = new Set([
    main.id,
    ...[...state.chosen.values()].map((r) => r.id),
    ...[...state.alts.values()].map((a) => a.recipe.id),
  ]);
  let best: { recipe: Recipe; score: number } | null = null;
  for (const r of ctx.recipes) {
    if (isSide(r) || used.has(r.id) || tooSlow(r, slot.date, ctx.filters)) continue;
    if (invalidReason(r, slot, people, helpers.ingById) !== null) continue;
    let score = baseScore(r, portions, ctx, helpers);
    if (r.prepMinutes != null && r.prepMinutes <= 20) score += SCORE.B_ALT_FAST;
    score += SCORE.W_JITTER * helpers.rng();
    if (!best || score > best.score || (score === best.score && r.id < best.recipe.id)) best = { recipe: r, score };
  }
  return best?.recipe ?? null;
}

/** Guarniciones válidas para todos los comensales del hueco, de mejor a peor. */
function rankSides(
  index: number,
  slots: MealSlotPlan[],
  state: State,
  ctx: MenuContext,
  helpers: Helpers,
): Scored[] {
  const slot = slots[index];
  const attendees = peopleOf(slot.attendeeIds, ctx);
  const portions = totalPortions(slot.attendeeIds, ctx.people);
  const valid = ctx.recipes.filter((r) => isSide(r) && invalidReason(r, slot, attendees, helpers.ingById) === null);
  const neighbours = new Set(
    [state.sides.get(index - 1), state.sides.get(index + 1)].filter((r): r is Recipe => !!r).map((r) => r.id),
  );
  const fresh = valid.filter((r) => !neighbours.has(r.id));
  const pool = fresh.length > 0 ? fresh : valid;
  const count = (id: string) => [...state.sides.values()].filter((r) => r.id === id).length;
  const ranked = pool.map((recipe) => {
    let score = baseScore(recipe, portions, ctx, helpers);
    if (count(recipe.id) >= 2) score -= SCORE.P_SIDE_REPEAT;
    return { recipe, score: score + SCORE.W_JITTER * helpers.rng() };
  });
  return ranked.sort((a, b) => b.score - a.score || a.recipe.id.localeCompare(b.recipe.id));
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
 * Huecos y recetas que quedan por generar: lo ya cocinado no se vuelve a llenar ni a repetir, y los
 * desayunos solo se ponen a mano. `kept` son los que ya están puestos: hay que volver a guardarlos.
 */
export function withoutCooked<M extends { date: string; slot: string; recipeId: string; cookedAt: string | null }>(
  slots: MealSlotPlan[],
  recipes: Recipe[],
  meals: M[],
): { slots: MealSlotPlan[]; recipes: Recipe[]; kept: M[] } {
  const cooked = meals.filter((m) => m.cookedAt);
  const taken = new Set(cooked.map((m) => `${m.date}|${m.slot}`));
  const used = new Set(cooked.map((m) => m.recipeId));
  return {
    slots: slots.filter((s) => s.slot !== 'desayuno' && !taken.has(`${s.date}|${s.slot}`)),
    recipes: recipes.filter((r) => !used.has(r.id)),
    kept: meals.filter((m) => m.slot === 'desayuno' && !m.cookedAt),
  };
}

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
  const state = newState();
  const recipeById = new Map(input.recipes.map((r) => [r.id, r]));
  let pantry = input.pantry;

  const validCounts = slots.map((s) => {
    const attendees = peopleOf(s.attendeeIds, input);
    return input.recipes.filter((r) => !isSide(r) && invalidReason(r, s, attendees, base.ingById) === null).length;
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
  /** Primera candidata que se puede servir: válida para todos o con alternativa disponible. */
  const choose = (ranked: Scored[], index: number, helpers: Helpers) => {
    for (const c of ranked) {
      if (!c.allergicIds) return { recipe: c.recipe };
      const alt = pickAlt(index, c.allergicIds, c.recipe, slots, state, input, helpers);
      if (alt) return { recipe: c.recipe, alt: { recipe: alt, attendeeIds: c.allergicIds } };
    }
    return null;
  };
  for (const index of order) {
    const helpers = { ...base, pantry, rng };
    const first = rankCandidates(index, slots, state, input, helpers, undefined, false, true);
    const validCount = first.validCount;
    let choice = choose(first.ranked, index, helpers);
    if (!choice && maxPrepFor(slots[index].date, input.filters) !== null) {
      // Solo el tiempo lo impide: se relaja para este hueco y se elige la más rápida.
      const relaxed = rankCandidates(index, slots, state, input, helpers, undefined, true, true).ranked;
      choice = choose(relaxed, index, helpers);
      if (choice) reasons.set(index, RELAXED_TIME_REASON);
    }
    if (!choice) {
      reasons.set(
        index,
        validCount === 0
          ? 'Ninguna receta es compatible con los comensales (alérgenos, gustos) y esta comida.'
          : 'Ya se han usado todas las recetas compatibles esta semana.',
      );
      continue;
    }
    state.chosen.set(index, choice.recipe);
    if (choice.alt) state.alts.set(index, choice.alt);
    if (choice.recipe.tags?.includes('pide_guarnicion')) {
      const side = rankSides(index, slots, state, input, helpers)[0];
      if (side) state.sides.set(index, side.recipe);
    }
    for (const part of mealParts(assignmentAt(index, slots, state), recipeById)) {
      pantry = applyCooking(pantry, part.recipe, part.attendeeIds, input.people).pantry;
    }
  }

  return slots.map((s, i) =>
    state.chosen.has(i)
      ? { ...assignmentAt(i, slots, state), ...(reasons.has(i) ? { reason: reasons.get(i) } : {}) }
      : { date: s.date, slot: s.slot, recipeId: null, attendeeIds: s.attendeeIds, reason: reasons.get(i) },
  );
}

function assignmentAt(i: number, slots: MealSlotPlan[], state: State): MenuAssignment {
  const s = slots[i];
  const alt = state.alts.get(i);
  const side = state.sides.get(i);
  return {
    date: s.date,
    slot: s.slot,
    recipeId: state.chosen.get(i)?.id ?? null,
    attendeeIds: s.attendeeIds,
    ...(side ? { sideRecipeId: side.id } : {}),
    ...(alt ? { altRecipeId: alt.recipe.id, altAttendeeIds: alt.attendeeIds } : {}),
  };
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
  /**
   * Elección a mano: tras las sugeridas, añade el resto de recetas que no chocan con alergias ni gustos,
   * incluidas las de ingredientes escritos a mano (la pantalla pide confirmación) y «Sobras».
   */
  includeAll = false,
): Recipe[] {
  const { slots, assignments, recipes } = input;
  if (slotIndex < 0 || slotIndex >= slots.length) return [];
  const state = stateFrom(input, slotIndex);
  const current = assignments[slotIndex]?.recipeId;
  const helpers = { ...makeHelpers(input), pantry: input.pantry, rng: createRng(`${input.seed}:${slotIndex}`) };
  const { ranked } = rankCandidates(slotIndex, slots, state, input, helpers, current ? new Set([current]) : undefined);
  const best = ranked.slice(0, n).map((s) => s.recipe);
  if (!includeAll) return best;
  const slot = slots[slotIndex];
  const attendees = peopleOf(slot.attendeeIds, input);
  const seen = new Set(best.map((r) => r.id));
  const rest = recipes.filter(
    (r) =>
      !isSide(r) &&
      r.id !== current &&
      !seen.has(r.id) &&
      (isLeftovers(r) || [null, 'extras'].includes(invalidReason(r, slot, attendees, helpers.ingById))),
  );
  return [...best, ...rest];
}

/** Estado de la semana según las asignaciones, sin contar el hueco `except`. */
function stateFrom(input: GenerateMenuInput & { assignments: MenuAssignment[] }, except: number): State {
  const state = newState();
  const byId = new Map(input.recipes.map((r) => [r.id, r]));
  input.assignments.forEach((a, i) => {
    if (i === except) return;
    const main = a.recipeId ? byId.get(a.recipeId) : undefined;
    if (main) state.chosen.set(i, main);
    const alt = a.altRecipeId ? byId.get(a.altRecipeId) : undefined;
    if (alt) state.alts.set(i, { recipe: alt, attendeeIds: a.altAttendeeIds ?? [] });
    const side = a.sideRecipeId ? byId.get(a.sideRecipeId) : undefined;
    if (side) state.sides.set(i, side);
  });
  return state;
}

/** Las `n` mejores guarniciones válidas para todos los comensales del hueco `slotIndex`. */
export function suggestSides(
  slotIndex: number,
  input: GenerateMenuInput & { assignments: MenuAssignment[] },
  n = 3,
): Recipe[] {
  if (slotIndex < 0 || slotIndex >= input.slots.length) return [];
  const helpers = { ...makeHelpers(input), pantry: input.pantry, rng: createRng(`${input.seed}:side:${slotIndex}`) };
  return rankSides(slotIndex, input.slots, stateFrom(input, slotIndex), input, helpers)
    .slice(0, n)
    .map((s) => s.recipe);
}

/** Guarnición para un plato puesto a mano: la mejor si la receta la pide, o null. */
export function sideFor(
  recipe: Recipe,
  slotIndex: number,
  input: GenerateMenuInput & { assignments: MenuAssignment[] },
): string | null {
  return recipe.tags?.includes('pide_guarnicion') ? (suggestSides(slotIndex, input, 1)[0]?.id ?? null) : null;
}

/** Las `n` mejores recetas (no guarnición) válidas para `altAttendeeIds`, sin repetir las de la semana. */
export function suggestAltRecipes(
  slotIndex: number,
  input: GenerateMenuInput & { assignments: MenuAssignment[] },
  altAttendeeIds: string[],
  n = 3,
): Recipe[] {
  if (slotIndex < 0 || slotIndex >= input.slots.length) return [];
  const state = stateFrom(input, slotIndex);
  const main = input.recipes.find((r) => r.id === input.assignments[slotIndex]?.recipeId);
  const slot = input.slots[slotIndex];
  const people = peopleOf(altAttendeeIds, input);
  const portions = totalPortions(altAttendeeIds, input.people);
  const helpers = { ...makeHelpers(input), pantry: input.pantry, rng: createRng(`${input.seed}:alt:${slotIndex}`) };
  const used = new Set([
    ...(main ? [main.id] : []),
    ...[...state.chosen.values()].map((r) => r.id),
    ...[...state.alts.values()].map((a) => a.recipe.id),
  ]);
  return input.recipes
    .filter((r) => !isSide(r) && !used.has(r.id) && invalidReason(r, slot, people, helpers.ingById) === null)
    .map((recipe) => {
      let score = baseScore(recipe, portions, input, helpers);
      if (recipe.prepMinutes != null && recipe.prepMinutes <= 20) score += SCORE.B_ALT_FAST;
      return { recipe, score: score + SCORE.W_JITTER * helpers.rng() };
    })
    .sort((a, b) => b.score - a.score || a.recipe.id.localeCompare(b.recipe.id))
    .slice(0, n)
    .map((s) => s.recipe);
}
