import * as Updates from 'expo-updates';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { dialog } from '@/components/dialog/DialogProvider';
import { reloadApp } from '@/lib/reloadApp';

/** Como mucho una comprobación cada 30 minutos al volver a la app. */
const MIN_INTERVAL_MS = 30 * 60 * 1000;

/**
 * Actualizaciones automáticas (EAS Update). La app busca una versión nueva al abrirse y al volver
 * al primer plano, la descarga sola y, cuando está lista, Pucherito avisa con un diálogo:
 * «Actualizar ahora» reinicia la app con la versión nueva; «Luego» la deja para la próxima vez
 * que se abra (se aplica sola). No hace nada en Expo Go ni en desarrollo.
 */
export function AppUpdateWatcher() {
  const { isUpdatePending, downloadedUpdate } = Updates.useUpdates();
  const lastCheck = useRef(0);
  const busy = useRef(false);
  const announced = useRef<string | null>(null);

  // Busca y descarga actualizaciones al volver la app al primer plano.
  useEffect(() => {
    if (!Updates.isEnabled || __DEV__) return;

    async function check() {
      if (busy.current || Date.now() - lastCheck.current < MIN_INTERVAL_MS) return;
      busy.current = true;
      lastCheck.current = Date.now();
      try {
        const result = await Updates.checkForUpdateAsync();
        if (result.isAvailable) await Updates.fetchUpdateAsync();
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
  }, []);

  // Cuando hay una versión descargada y lista, se avisa una vez.
  useEffect(() => {
    if (!Updates.isEnabled || __DEV__ || !isUpdatePending) return;
    const id = downloadedUpdate?.updateId ?? 'pendiente';
    if (announced.current === id) return;
    announced.current = id;
    void (async () => {
      const now = await dialog.confirm({
        title: '¡Hay una versión nueva!',
        message:
          'Ya está descargada. Actualiza ahora para tener lo último; tardará un momento. Si lo dejas para luego, se pondrá sola la próxima vez que abras Al Gramo.',
        confirmText: 'Actualizar ahora',
        cancelText: 'Luego',
        mood: 'happy',
      });
      if (now) await reloadApp();
    })();
  }, [isUpdatePending, downloadedUpdate]);

  return null;
}
