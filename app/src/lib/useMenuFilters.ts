import { useCallback, useEffect, useState } from 'react';

import { loadMenuPrefs, saveMenuPrefs } from '@/lib/data';
import { NO_PREFS, type MenuPrefs } from '@/lib/menuPrefs';
import { readWeekPrefs, writeWeekPrefs } from '@/lib/menuPlan';

/**
 * Filtros del menú: los guardados del hogar (Supabase) y, si los hay, los ajustados solo para
 * esta semana en este móvil (AsyncStorage, por hogar y semana). Los efectivos son
 * los de la semana si existen y, si no, los del hogar.
 */
export function useMenuFilters(householdId: string, week: string) {
  const [saved, setSaved] = useState<MenuPrefs>(NO_PREFS);
  const [override, setOverride] = useState<{ week: string; prefs: MenuPrefs | null } | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadMenuPrefs(householdId)
      .then((prefs) => {
        if (!cancelled) setSaved(prefs);
      })
      .catch((e) => console.warn('No se pudieron leer las preferencias del menú', e));
    return () => {
      cancelled = true;
    };
  }, [householdId]);

  useEffect(() => {
    let cancelled = false;
    void readWeekPrefs(householdId, week).then((prefs) => {
      if (!cancelled) setOverride({ week, prefs });
    });
    return () => {
      cancelled = true;
    };
  }, [householdId, week]);

  const weekPrefs = override && override.week === week ? override.prefs : null;
  const effective = weekPrefs ?? saved;

  /** Usa estos filtros solo para la semana indicada. */
  const applyForWeek = useCallback(
    async (prefs: MenuPrefs) => {
      setOverride({ week, prefs });
      await writeWeekPrefs(householdId, week, prefs);
    },
    [householdId, week],
  );

  /** Guarda para el hogar (Supabase) y quita el ajuste de esta semana. Lanza si falla. */
  const saveForever = useCallback(
    async (prefs: MenuPrefs) => {
      await saveMenuPrefs(householdId, prefs);
      setSaved(prefs);
      setOverride({ week, prefs: null });
      await writeWeekPrefs(householdId, week, null);
    },
    [householdId, week],
  );

  return { effective, saved, isWeekOnly: weekPrefs !== null, applyForWeek, saveForever };
}
