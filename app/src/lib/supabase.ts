import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import { AppState } from 'react-native';

import type { Database } from '@/lib/database.types';

// Primero las variables EXPO_PUBLIC_* (desarrollo); si no llegaron al empaquetar (EAS),
// las mismas claves públicas desde la configuración de la app (app.config.ts → extra).
const extra = (Constants.expoConfig?.extra ?? {}) as { supabaseUrl?: string; supabaseAnonKey?: string };
const url = process.env.EXPO_PUBLIC_SUPABASE_URL || extra.supabaseUrl;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || extra.supabaseAnonKey;

/** Es true cuando app/.env tiene la URL y la clave pública de Supabase. */
export const isSupabaseConfigured = Boolean(url && anonKey);

/**
 * Cliente de Supabase. Si faltan las claves se crea con valores de relleno para no
 * romper la app al arrancar; la puerta del layout raíz avisa y nunca lo usa.
 */
export const supabase = createClient<Database>(
  url || 'http://localhost.invalid',
  anonKey || 'sin-configurar',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      // shortcut: en Hermes no hay WebCrypto (verificador con Math.random y reto «plain»);
      // añadir expo-crypto cuando toque compilar una APK.
      flowType: 'pkce',
    },
  },
);

/** Cliente que actúa con el token de otra sesión, sin tocar la guardada. */
export function clientWithToken(token: string) {
  return createClient<Database>(url!, anonKey!, { accessToken: async () => token });
}

// Solo renueva la sesión mientras la app está en primer plano.
if (isSupabaseConfigured) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
