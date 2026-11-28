import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { usePucherito } from '@/components/pucherito/PucheritoProvider';

const KEY = 'updates.lastCheck';
/** Como mucho una comprobación cada 6 horas. */
const MIN_INTERVAL_MS = 6 * 60 * 60 * 1000;

/**
 * Al volver la app al primer plano busca una actualización (EAS Update), la descarga
 * y avisa con Pucherito; se aplica la próxima vez que se abra la app.
 * No hace nada en Expo Go ni en desarrollo (Updates.isEnabled es false).
 */
export function AppUpdateWatcher() {
  const { say } = usePucherito();
  const busy = useRef(false);

  useEffect(() => {
    if (!Updates.isEnabled || __DEV__) return;

    async function check() {
      if (busy.current) return;
      busy.current = true;
      try {
        const last = Number((await AsyncStorage.getItem(KEY)) ?? 0);
        if (Date.now() - last < MIN_INTERVAL_MS) return;
        await AsyncStorage.setItem(KEY, String(Date.now()));
        const result = await Updates.checkForUpdateAsync();
        if (!result.isAvailable) return;
        const fetched = await Updates.fetchUpdateAsync();
        if (fetched.isNew) {
          say('Hay una versión nueva de Al Gramo. Se aplicará la próxima vez que abras la app.', 'happy');
        }
      } catch {
        // Sin conexión o sin servidor de actualizaciones: se reintenta más adelante.
      } finally {
        busy.current = false;
      }
    }

    void check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    return () => sub.remove();
  }, [say]);

  return null;
}
