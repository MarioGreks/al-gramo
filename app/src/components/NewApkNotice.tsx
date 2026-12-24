import * as Updates from 'expo-updates';
import { useEffect, useRef } from 'react';
import { Linking } from 'react-native';

import { dialog } from '@/components/dialog/DialogProvider';
import { needsNewApk } from '@/lib/apkNotice';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

/**
 * Avisa, una vez por arranque, de que hay una APK que instalar a mano (tabla `app_release`).
 * Sin conexión, sin tabla, sin fila o en desarrollo no hace nada.
 */
export function NewApkNotice() {
  const { status } = useSession();
  const checked = useRef(false);

  useEffect(() => {
    if (!Updates.isEnabled || __DEV__ || status !== 'ready' || checked.current) return;
    checked.current = true;
    void (async () => {
      // Si la consulta falla, `data` llega a null y no se molesta.
      const { data } = await supabase.from('app_release').select('*').maybeSingle();
      if (!data || !needsNewApk(Updates.runtimeVersion, data)) return;
      const download = await dialog.confirm({
        title: `Toca instalar la versión ${data.version}`,
        message:
          'La que tienes dejará de recibir mejoras. Descarga la nueva e instálala encima. No desinstales la actual: así no se pierde nada.',
        confirmText: 'Descargar',
        cancelText: 'Luego',
      });
      if (!download) return;
      try {
        await Linking.openURL(data.url);
      } catch {
        await dialog.notify({
          title: 'No se ha podido abrir la descarga',
          message: `Ábrela desde el navegador: ${data.url}`,
        });
      }
    })();
  }, [status]);

  return null;
}
