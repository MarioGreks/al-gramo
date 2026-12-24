import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  loadCatalogFor,
  loadPantry,
  loadRatings,
  loadPeople,
  loadProducts,
  recentRecipeIds,
  weekDays,
  weekSupermarket,
  type Catalog,
  type MenuMealInfo,
  type RatingSummary,
} from '@/lib/data';
import { parseMenuPrefs, type MenuPrefs } from '@/lib/menuPrefs';
import { isWeekendDate, recipesOfHousehold, type MenuContext, type MealSlotPlan, type Person } from '@/lib/planner';

/** Todo lo que necesita el planificador para generar o sugerir platos. */
export type PlanContext = Omit<MenuContext, 'seed'> & {
  catalog: Catalog;
  /** Valoraciones por receta: media, nº de votos y voto propio. */
  ratingSummaries: Map<string, RatingSummary>;
};

/** Carga catálogo, personas, despensa, productos (del súper de esa semana) y recetas recientes. */
export async function loadPlanContext(
  householdId: string,
  week: string,
  meals: MenuMealInfo[],
): Promise<PlanContext> {
  const [catalog, people, pantry, recent, supermarket, ratingSummaries] = await Promise.all([
    loadCatalogFor(meals),
    loadPeople(householdId),
    loadPantry(householdId),
    recentRecipeIds(householdId, week),
    weekSupermarket(householdId, week),
    loadRatings(householdId),
  ]);
  const products = supermarket
    ? await loadProducts(
        supermarket.id,
        catalog.ingredients.map((i) => i.id),
      )
    : [];
  return {
    catalog,
    recipes: recipesOfHousehold(catalog.recipes, householdId),
    ingredients: catalog.ingredients,
    people,
    pantry,
    products,
    recentRecipeIds: recent,
    ratings: Object.fromEntries([...ratingSummaries].map(([id, r]) => [id, r.average])),
    ratingSummaries,
  };
}

/** Comida y cena de cada día y, al final, los desayunos (opcionales) del fin de semana, con todos los comensales. */
export function weekSlots(week: string, people: Person[]): MealSlotPlan[] {
  const attendeeIds = people.map((p) => p.id);
  const days = weekDays(week);
  return [
    ...days.flatMap((date) => [
      { date, slot: 'comida' as const, attendeeIds },
      { date, slot: 'cena' as const, attendeeIds },
    ]),
    ...days.filter(isWeekendDate).map((date) => ({ date, slot: 'desayuno' as const, attendeeIds })),
  ];
}

function regenKey(householdId: string, week: string): string {
  return `algramo.regen.${householdId}.${week}`;
}

/** Cuántas veces se ha regenerado el menú de esa semana en este móvil. */
export async function readRegenCount(householdId: string, week: string): Promise<number> {
  try {
    return Number(await AsyncStorage.getItem(regenKey(householdId, week))) || 0;
  } catch {
    return 0;
  }
}

export async function bumpRegenCount(householdId: string, week: string): Promise<number> {
  const next = (await readRegenCount(householdId, week)) + 1;
  try {
    await AsyncStorage.setItem(regenKey(householdId, week), String(next));
  } catch {
    // Sin almacenamiento no pasa nada: solo se repetiría la variación.
  }
  return next;
}

function weekPrefsKey(householdId: string, week: string): string {
  return `algramo.menuPrefs.${householdId}.${week}`;
}

/** Ajustes "solo esta semana" de este móvil (null si no hay). No se guardan en Supabase. */
export async function readWeekPrefs(householdId: string, week: string): Promise<MenuPrefs | null> {
  try {
    const raw = await AsyncStorage.getItem(weekPrefsKey(householdId, week));
    return raw ? parseMenuPrefs(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/** Guarda (o, con null, borra) los ajustes de una semana. */
export async function writeWeekPrefs(householdId: string, week: string, prefs: MenuPrefs | null): Promise<void> {
  try {
    if (prefs) await AsyncStorage.setItem(weekPrefsKey(householdId, week), JSON.stringify(prefs));
    else await AsyncStorage.removeItem(weekPrefsKey(householdId, week));
  } catch {
    // Sin almacenamiento, el ajuste solo dura hasta cerrar la hoja.
  }
}
