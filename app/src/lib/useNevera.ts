import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { afterTransition } from '@/lib/afterTransition';

import {
  adjustPantry,
  buildNeveraItems,
  loadCatalog,
  loadPantryEntries,
  clearPantry,
  removePantryItem,
  setPantryAmount,
  subscribePantry,
  type NeveraItem,
} from '@/lib/data';
import type { Ingredient } from '@/lib/planner';

type State = { items: NeveraItem[]; ingredients: Ingredient[] };

/**
 * Nevera del hogar: carga, tiempo real (solo con la pestaña a la vista) y acciones con
 * actualización optimista. Los errores de las acciones se lanzan para que la pantalla avise.
 */
export function useNevera(householdId: string) {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState(false);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const id = ++seq.current;
    try {
      const [entries, catalog] = await Promise.all([loadPantryEntries(householdId), loadCatalog()]);
      if (id !== seq.current) return;
      setState({ items: buildNeveraItems(entries, catalog.ingredients), ingredients: catalog.ingredients });
      setError(false);
    } catch (e) {
      console.warn('Error al cargar la nevera', e);
      if (id === seq.current) setError(true);
    }
  }, [householdId]);

  // Siempre la última versión de load dentro de la suscripción.
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      const cancelLoad = afterTransition(() => void load());
      let timer: ReturnType<typeof setTimeout> | null = null;
      const unsubscribe = subscribePantry(householdId, () => {
        // Agrupa ráfagas de cambios en una sola recarga.
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => void loadRef.current(), 250);
      });
      return () => {
        cancelLoad();
        if (timer) clearTimeout(timer);
        unsubscribe();
      };
    }, [householdId, load]),
  );

  const patch = (fn: (items: NeveraItem[]) => NeveraItem[]) =>
    setState((s) => (s ? { ...s, items: fn(s.items) } : s));

  /** Fija la cantidad (0 = ya no queda). Optimista; si falla, recarga y lanza el error. */
  const save = useCallback(
    async (item: NeveraItem, amount: number) => {
      const now = new Date().toISOString();
      patch((list) =>
        amount > 0
          ? list.map((i) => (i.ingredientId === item.ingredientId ? { ...i, amount, updatedAt: now } : i))
          : list.filter((i) => i.ingredientId !== item.ingredientId),
      );
      try {
        if (amount > 0) await setPantryAmount(householdId, item.ingredientId, amount, item.unit);
        else await removePantryItem(householdId, item.ingredientId);
      } catch (e) {
        await load();
        throw e;
      }
    },
    [householdId, load],
  );

  /** "Ya no queda": borra el ingrediente. */
  const remove = useCallback((item: NeveraItem) => save(item, 0), [save]);

  /** Añade a mano: suma a lo que haya (ajuste atómico en el servidor). */
  const add = useCallback(
    async (ingredient: Ingredient, amount: number) => {
      await adjustPantry(householdId, [{ ingredientId: ingredient.id, delta: amount, unit: ingredient.unit }]);
      await load();
    },
    [householdId, load],
  );

  /** Vacía la nevera entera. Optimista; si falla, recarga y lanza el error. */
  const clear = useCallback(async () => {
    patch(() => []);
    try {
      await clearPantry(householdId);
    } catch (e) {
      await load();
      throw e;
    }
  }, [householdId, load]);

  return { data: state, error, load, save, remove, add, clear };
}
