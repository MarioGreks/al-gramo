import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Configuración dinámica: parte de app.json y añade los datos de la cuenta de Expo
 * desde variables de entorno (app/.env en local, variables de EAS en la nube),
 * para que el repositorio no contenga datos de ninguna cuenta concreta.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const owner = process.env.EXPO_OWNER;
  const projectId = process.env.EAS_PROJECT_ID;

  return {
    ...config,
    name: config.name ?? 'Al Gramo',
    slug: config.slug ?? 'algramo',
    ...(owner ? { owner } : {}),
    extra: {
      ...config.extra,
      ...(projectId ? { eas: { projectId } } : {}),
    },
  };
};
