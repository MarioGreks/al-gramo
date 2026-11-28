import { DevSettings } from 'react-native';

/**
 * Reinicia la app para que los estilos se recalculen (p. ej. tras cambiar el tamaño de la letra).
 * TODO: cuando se añada expo-updates, usar `Updates.reloadAsync()` en producción
 * (DevSettings.reload no existe fuera de desarrollo).
 */
export async function reloadApp(): Promise<void> {
  DevSettings.reload();
}
