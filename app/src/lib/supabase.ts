import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import type { Database } from '@/lib/database.types';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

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
    },
  },
);

// Solo renueva la sesión mientras la app está en primer plano.
if (isSupabaseConfigured) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
