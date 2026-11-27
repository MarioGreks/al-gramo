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
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export type SessionStatus = 'loading' | 'not-configured' | 'error' | 'ready';

type SessionValue = {
  status: SessionStatus;
  userId: string | null;
  household: Household | null;
  /** True si el usuario es administrador de su hogar activo. */
  isAdmin: boolean;
  refreshHousehold: () => Promise<void>;
  retry: () => void;
};

const ACTIVE_HOUSEHOLD_KEY = 'algramo.activeHousehold';

const SessionContext = createContext<SessionValue | null>(null);

/** Carga el hogar del usuario: el activo guardado si sigue siendo suyo, si no el primero. */
async function loadHousehold(
  userId: string,
): Promise<{ household: Household | null; isAdmin: boolean }> {
  const { data: members, error } = await supabase
    .from('household_members')
    .select('household_id, role')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  if (!members || members.length === 0) {
    await AsyncStorage.removeItem(ACTIVE_HOUSEHOLD_KEY);
    return { household: null, isAdmin: false };
  }
  let savedId: string | null = null;
  try {
    savedId = await AsyncStorage.getItem(ACTIVE_HOUSEHOLD_KEY);
  } catch {
    savedId = null;
  }
  const member = members.find((m) => m.household_id === savedId) ?? members[0];
  const { data: household, error: hError } = await supabase
    .from('households')
    .select('*')
    .eq('id', member.household_id)
    .single();
  if (hError) throw hError;
  await AsyncStorage.setItem(ACTIVE_HOUSEHOLD_KEY, household.id);
  return { household, isAdmin: member.role === 'admin' };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>(
    isSupabaseConfigured ? 'loading' : 'not-configured',
  );
  const [userId, setUserId] = useState<string | null>(null);
  const [household, setHousehold] = useState<Household | null>(null);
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
        const result = await loadHousehold(uid);
        if (cancelled) return;
        setUserId(uid);
        setHousehold(result.household);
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
    if (!userId) return;
    const result = await loadHousehold(userId);
    setHousehold(result.household);
    setIsAdmin(result.isAdmin);
  }, [userId]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const value = useMemo(
    () => ({ status, userId, household, isAdmin, refreshHousehold, retry }),
    [status, userId, household, isAdmin, refreshHousehold, retry],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession debe usarse dentro de SessionProvider');
  return ctx;
}
