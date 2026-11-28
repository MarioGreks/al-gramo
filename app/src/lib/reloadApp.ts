import { DevSettings } from 'react-native';
import * as Updates from 'expo-updates';

/**
 * Reinicia la app para que los estilos se recalculen (p. ej. tras cambiar el tamaño de la letra)
 * o para aplicar una actualización ya descargada. En la APK usa expo-updates;
 * en Expo Go y en desarrollo usa DevSettings.reload().
 */
export async function reloadApp(): Promise<void> {
  if (Updates.isEnabled && !__DEV__) {
    await Updates.reloadAsync();
    return;
  }
  DevSettings.reload();
}
