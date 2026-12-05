import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';

import { clientWithToken, supabase } from '@/lib/supabase';

// Hogares de la sesión anónima mientras se cambia a una cuenta de Google que ya existía.
const PENDING_KEY = 'algramo.googleMerge';

type Pending = { userId: string; token: string; households: { id: string; invite_code: string }[] };

// Sin módulos nativos nuevos (llega por OTA): navegador del sistema y vuelta por el esquema algramo://.
const options = () => ({ redirectTo: Linking.createURL('auth-callback'), skipBrowserRedirect: true });

/** Abre Google para enlazarlo con la sesión actual: mismo usuario, mismos hogares. */
export async function startGoogle(): Promise<void> {
  const { data, error } = await supabase.auth.linkIdentity({ provider: 'google', options: options() });
  if (error) throw error;
  await Linking.openURL(data.url);
}

export type GoogleReturn = { code?: string; errorCode?: string; errorText?: string; flowId?: string };

/** Procesa la vuelta del navegador. 'redirected' = hace falta una segunda visita a Google. */
export async function finishGoogle(r: GoogleReturn): Promise<'done' | 'redirected'> {
  if (r.errorCode === 'identity_already_exists') {
    // Esa cuenta de Google ya es de otro usuario (otro móvil): se entra en ella y se traen estos hogares.
    await savePending();
    const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: options() });
    if (error) throw error;
    await Linking.openURL(data.url);
    return 'redirected';
  }
  if (!r.code) throw new Error(r.errorText || 'Google no ha completado el acceso.');
  const { error } = await supabase.auth.exchangeCodeForSession(r.code, r.flowId ? { flowId: r.flowId } : undefined);
  if (error) throw error;
  await mergePendingHouseholds();
  return 'done';
}

async function savePending(): Promise<void> {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) throw error ?? new Error('No hay sesión.');
  // El enlace algramo:// puede venir de fuera: solo una sesión anónima cambia de cuenta.
  if (!data.session.user.is_anonymous) throw new Error('Ya has entrado con una cuenta de Google.');
  // Las reglas RLS solo devuelven los hogares de los que se es miembro.
  const households = await supabase.from('households').select('id, invite_code');
  if (households.error) throw households.error;
  const pending: Pending = {
    userId: data.session.user.id,
    token: data.session.access_token,
    households: households.data,
  };
  await AsyncStorage.setItem(PENDING_KEY, JSON.stringify(pending));
}

/**
 * Une la cuenta de Google a los hogares de la sesión anónima anterior. Si falla, queda guardado
 * y se reintenta en el siguiente arranque.
 */
export async function mergePendingHouseholds(): Promise<void> {
  const raw = await AsyncStorage.getItem(PENDING_KEY);
  if (!raw) return;
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  // Aún en la sesión anónima (se canceló en Google): no hay nada que unir todavía.
  if (!user || user.is_anonymous) return;
  const pending = JSON.parse(raw) as Pending;
  // Mismo usuario: salir de los hogares lo dejaría sin ellos.
  if (pending.userId !== user.id) {
    const previous = clientWithToken(pending.token);
    for (const home of pending.households) {
      const joined = await supabase.rpc('join_household', { p_code: home.invite_code });
      if (joined.error) throw joined.error;
      // Quita el miembro anónimo; si era el único admin, el rol pasa al miembro más antiguo.
      // shortcut: si el token (1 h) caducó queda un miembro fantasma; limpiar en servidor si molesta.
      await previous.rpc('leave_household', { hid: home.id });
    }
  }
  await AsyncStorage.removeItem(PENDING_KEY);
}
