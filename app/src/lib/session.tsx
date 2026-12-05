import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { Household } from '@/lib/database.types';
import { mergePendingHouseholds } from '@/lib/google';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export type SessionStatus = 'loading' | 'not-configured' | 'error' | 'ready';

type SessionValue = {
  status: SessionStatus;
  userId: string | null;
  household: Household | null;
  /** Todos los hogares del usuario, por fecha de alta como miembro. */
  households: Household[];
  /** True si el usuario es administrador de su hogar activo. */
  isAdmin: boolean;
  refreshHousehold: () => Promise<void>;
  /** Cambia el hogar activo (y lo recuerda). */
  switchHousehold: (id: string) => Promise<void>;
  retry: () => void;
};

const ACTIVE_HOUSEHOLD_KEY = 'algramo.activeHousehold';

const SessionContext = createContext<SessionValue | null>(null);

/** Carga el hogar del usuario: el activo guardado si sigue siendo suyo, si no el primero. */
async function loadHousehold(
  userId: string,
): Promise<{ household: Household | null; households: Household[]; isAdmin: boolean }> {
  const { data: members, error } = await supabase
    .from('household_members')
    .select('household_id, role')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  if (!members || members.length === 0) {
    await AsyncStorage.removeItem(ACTIVE_HOUSEHOLD_KEY);
    return { household: null, households: [], isAdmin: false };
  }
  let savedId: string | null = null;
  try {
    savedId = await AsyncStorage.getItem(ACTIVE_HOUSEHOLD_KEY);
  } catch {
    savedId = null;
  }
  const member = members.find((m) => m.household_id === savedId) ?? members[0];
  const { data: rows, error: hError } = await supabase
    .from('households')
    .select('*')
    .in('id', members.map((m) => m.household_id));
  if (hError) throw hError;
  const households = members
    .map((m) => rows?.find((h) => h.id === m.household_id))
    .filter((h): h is Household => !!h);
  const household = households.find((h) => h.id === member.household_id);
  if (!household) throw new Error('No se pudo cargar el hogar.');
  await AsyncStorage.setItem(ACTIVE_HOUSEHOLD_KEY, household.id);
  return { household, households, isAdmin: member.role === 'admin' };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>(
    isSupabaseConfigured ? 'loading' : 'not-configured',
  );
  const [userId, setUserId] = useState<string | null>(null);
  const [household, setHousehold] = useState<Household | null>(null);
  const [households, setHouseholds] = useState<Household[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    (async () => {
      setStatus('loading');
      try {
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        let uid = sessionData.session?.user.id ?? null;
        if (!uid) {
          const { data, error } = await supabase.auth.signInAnonymously();
          if (error) throw error;
          uid = data.user?.id ?? null;
        }
        if (!uid) throw new Error('No se pudo crear la sesión.');
        // Un fallo aquí no impide abrir la app: se reintenta en el siguiente arranque.
        await mergePendingHouseholds().catch((e) => console.warn('Hogares sin unir', e));
        const result = await loadHousehold(uid);
        if (cancelled) return;
        setUserId(uid);
        setHousehold(result.household);
        setHouseholds(result.households);
        setIsAdmin(result.isAdmin);
        setStatus('ready');
      } catch (e) {
        console.warn('Error al iniciar la sesión', e);
        if (!cancelled) setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const refreshHousehold = useCallback(async () => {
    // El usuario se lee de la sesión: cambia al entrar con Google.
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user.id;
    if (!uid) return;
    const result = await loadHousehold(uid);
    setUserId(uid);
    setHousehold(result.household);
    setHouseholds(result.households);
    setIsAdmin(result.isAdmin);
  }, []);

  const switchHousehold = useCallback(
    async (id: string) => {
      await AsyncStorage.setItem(ACTIVE_HOUSEHOLD_KEY, id);
      await refreshHousehold();
    },
    [refreshHousehold],
  );

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const value = useMemo(
    () => ({ status, userId, household, households, isAdmin, refreshHousehold, switchHousehold, retry }),
    [status, userId, household, households, isAdmin, refreshHousehold, switchHousehold, retry],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession debe usarse dentro de SessionProvider');
  return ctx;
}
