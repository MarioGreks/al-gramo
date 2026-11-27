import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  loadCatalog,
  loadPantry,
  loadPeople,
  loadProducts,
  recentRecipeIds,
  supermarketIdBySlug,
  weekDays,
  type Catalog,
} from '@/lib/data';
import type { MenuContext, MealSlotPlan, Person } from '@/lib/planner';

/** Todo lo que necesita el planificador para generar o sugerir platos. */
export type PlanContext = Omit<MenuContext, 'seed'> & { catalog: Catalog };

/** Carga catálogo, personas, despensa, productos (Mercadona) y recetas recientes. */
export async function loadPlanContext(householdId: string, week: string): Promise<PlanContext> {
  const [catalog, people, pantry, recent, supermarketId] = await Promise.all([
    loadCatalog(),
    loadPeople(householdId),
    loadPantry(householdId),
    recentRecipeIds(householdId, week),
    supermarketIdBySlug('mercadona'),
  ]);
  const products = supermarketId
    ? await loadProducts(
        supermarketId,
        catalog.ingredients.map((i) => i.id),
      )
    : [];
  return {
    catalog,
    recipes: catalog.recipes,
    ingredients: catalog.ingredients,
    people,
    pantry,
    products,
    recentRecipeIds: recent,
  };
}

/** Los 14 huecos de la semana (comida y cena de cada día) con todos los comensales. */
export function weekSlots(week: string, people: Person[]): MealSlotPlan[] {
  const attendeeIds = people.map((p) => p.id);
  return weekDays(week).flatMap((date) => [
    { date, slot: 'comida' as const, attendeeIds },
    { date, slot: 'cena' as const, attendeeIds },
  ]);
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
