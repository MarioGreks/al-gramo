import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { afterTransition } from '@/lib/afterTransition';

import {
  addCustomItem,
  clearShoppingList,
  deleteItem,
  generateShoppingList,
  getOrCreateMenu,
  loadMenu,
  loadShoppingList,
  setCustomPrice,
  setMenuSupermarket,
  subscribeShoppingList,
  toggleChecked,
  weekSupermarket,
  type ShoppingEntry,
} from '@/lib/data';
import type { Supermarket } from '@/lib/database.types';

type State = { week: string; menuId: string; hasMenu: boolean; supermarket: Supermarket | null; entries: ShoppingEntry[] };

/**
 * Lista de la compra de una semana: carga, tiempo real (solo con la pestaña a la vista),
 * tachado optimista y acciones. Los errores de las acciones se lanzan para que la pantalla avise.
 */
export function useShoppingList(householdId: string, week: string) {
  const [state, setState] = useState<State | null>(null);
  const [errorWeek, setErrorWeek] = useState<string | null>(null);
  const seq = useRef(0);
  const current = state && state.week === week ? state : null;
  /** Id del menú de cada semana ya consultada (no cambia). */
  const menuIds = useRef<Record<string, string>>({});
  /** Líneas tachadas/destachadas en este móvil que el servidor aún no ha confirmado: id → estado. */
  const pending = useRef(new Map<string, boolean>());

  const load = useCallback(async () => {
    const id = ++seq.current;
    try {
      const menuId = menuIds.current[week] ?? (await getOrCreateMenu(householdId, week));
      menuIds.current[week] = menuId;
      const [meals, entries, supermarket] = await Promise.all([
        loadMenu(menuId),
        loadShoppingList(householdId, menuId),
        weekSupermarket(householdId, week),
      ]);
      if (id !== seq.current) return;
      // Una recarga puede llegar antes de que el servidor guarde un toque reciente:
      // se respeta lo que el usuario acaba de marcar en este móvil.
      const merged = pending.current.size
        ? entries.map((e) => (pending.current.has(e.id) ? { ...e, checked: pending.current.get(e.id)! } : e))
        : entries;
      setState({ week, menuId, hasMenu: meals.length > 0, supermarket, entries: merged });
      setErrorWeek(null);
    } catch (e) {
      console.warn('Error al cargar la lista de la compra', e);
      if (id === seq.current) setErrorWeek(week);
    }
  }, [householdId, week]);

  // Siempre la última versión de load dentro de la suscripción.
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  // Recarga al volver a la pestaña y escucha cambios de otros móviles mientras está a la vista.
  useFocusEffect(
    useCallback(() => {
      const cancelLoad = afterTransition(() => void load());
      let timer: ReturnType<typeof setTimeout> | null = null;
      const unsubscribe = subscribeShoppingList(householdId, (change) => {
        const rowId = change.row.id;
        if (change.type === 'UPDATE' && rowId) {
          // Eco de un toque de este móvil: ya está pintado.
          if (pending.current.has(rowId)) return;
          // Tachado o precio desde otro móvil: se aplica solo esa línea, sin descargar la lista entera.
          setState((s) =>
            s
              ? {
                  ...s,
                  entries: s.entries.map((e) => (e.id === rowId
                      ? { ...e, checked: Boolean(change.row.checked), price: Number(change.row.estimated_price ?? 0) }
                      : e)),
                }
              : s,
          );
          return;
        }
        // Altas y bajas (rehacer la lista, cosas sueltas): una sola recarga agrupada.
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => void loadRef.current(), 400);
      });
      return () => {
        cancelLoad();
        if (timer) clearTimeout(timer);
        unsubscribe();
      };
    }, [householdId, load]),
  );

  const setEntries = (fn: (entries: ShoppingEntry[]) => ShoppingEntry[]) =>
    setState((s) => (s ? { ...s, entries: fn(s.entries) } : s));

  /** Tacha o destacha con actualización optimista; si falla, recarga y lanza el error. */
  const toggle = useCallback(
    async (entry: ShoppingEntry) => {
      const checked = !entry.checked;
      pending.current.set(entry.id, checked);
      setEntries((list) => list.map((e) => (e.id === entry.id ? { ...e, checked } : e)));
      try {
        await toggleChecked(entry, checked);
      } catch (e) {
        pending.current.delete(entry.id);
        await load();
        throw e;
      } finally {
        // Deja pasar el eco del servidor antes de volver a escuchar esa línea.
        setTimeout(() => {
          if (pending.current.get(entry.id) === checked) pending.current.delete(entry.id);
        }, 1500);
      }
    },
    [load],
  );

  const generate = useCallback(async () => {
    if (!current) return { total: 0, count: 0 };
    const result = await generateShoppingList(householdId, current.menuId);
    await load();
    return result;
  }, [current, householdId, load]);

  /** Cambia el súper de la semana y rehace la lista con sus productos (lo tachado se queda). */
  const chooseSupermarket = useCallback(
    async (supermarketId: string) => {
      if (!current) return;
      const previous = current.supermarket?.id;
      await setMenuSupermarket(current.menuId, supermarketId);
      try {
        await generateShoppingList(householdId, current.menuId);
      } catch (e) {
        // La lista sigue siendo la del súper de antes: se deja también el súper.
        if (previous) await setMenuSupermarket(current.menuId, previous).catch(() => {});
        throw e;
      } finally {
        await load();
      }
    },
    [current, householdId, load],
  );

  const addCustom = useCallback(
    async (name: string) => {
      if (!current) return;
      await addCustomItem(householdId, current.menuId, name);
      await load();
    },
    [current, householdId, load],
  );

  const setPrice = useCallback(
    async (entry: ShoppingEntry, price: number | null) => {
      await setCustomPrice(entry.id, price);
      await load();
    },
    [load],
  );

  const remove = useCallback(
    async (entry: ShoppingEntry) => {
      setEntries((list) => list.filter((e) => e.id !== entry.id));
      try {
        await deleteItem(entry.id);
      } catch (e) {
        await load();
        throw e;
      }
    },
    [load],
  );

  /** Vacía la lista de la semana. */
  const clear = useCallback(async () => {
    if (!current) return;
    setEntries(() => []);
    try {
      await clearShoppingList(current.menuId);
    } catch (e) {
      await load();
      throw e;
    }
  }, [current, load]);

  return { data: current, error: errorWeek === week, load, toggle, generate, chooseSupermarket, addCustom, setPrice, remove, clear };
}
