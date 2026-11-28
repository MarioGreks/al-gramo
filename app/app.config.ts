import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ConfigContext, ExpoConfig } from 'expo/config';

// EAS CLI evalúa esta configuración con la carga de .env desactivada (EXPO_NO_DOTENV), así que
// leemos app/.env a mano: owner, projectId y las claves públicas deben estar al compilar y publicar.
// Solo se rellenan las variables que no existan ya (las de EAS o del sistema mandan).
function loadDotEnv(file: string) {
  if (!existsSync(file)) return;
  const lines = readFileSync(file, 'utf8').split('\n');
  for (const raw of lines) {
    const line = raw.replace('\r', '').trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    if (process.env[key] !== undefined) continue;
    process.env[key] = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
  }
}
loadDotEnv(join(process.cwd(), '.env'));

/**
 * Configuración dinámica: parte de app.json y añade los datos de la cuenta de Expo
 * desde variables de entorno (app/.env en local, app/.env también viaja en EAS Build
 * gracias a app/.easignore), para que el repositorio no contenga datos de ninguna cuenta.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const owner = process.env.EXPO_OWNER;
  const projectId = process.env.EAS_PROJECT_ID;

  return {
    ...config,
    name: config.name ?? 'Al Gramo',
    slug: config.slug ?? 'algramo',
    ...(owner ? { owner } : {}),
    // La URL de EAS Update solo existe si hay proyecto de EAS configurado.
    ...(projectId
      ? { updates: { ...config.updates, url: `https://u.expo.dev/${projectId}` } }
      : {}),
    extra: {
      ...config.extra,
      ...(projectId ? { eas: { projectId } } : {}),
      // Claves PÚBLICAS de Supabase (la seguridad la ponen las reglas RLS). Van aquí además de en
      // EXPO_PUBLIC_*, porque EAS Build y EAS Update no siempre cargan app/.env al empaquetar.
      supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
      supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    },
  };
};
