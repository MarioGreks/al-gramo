import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { Button } from '@/components/Button';
import { Message } from '@/components/Message';
import { useTheme } from '@/hooks/use-theme';
import { finishGoogle } from '@/lib/google';
import { useSession } from '@/lib/session';

/** Vuelta del navegador tras Google (algramo://auth-callback). */
export default function AuthCallback() {
  const theme = useTheme();
  const { refreshHousehold } = useSession();
  const params = useLocalSearchParams<{
    code?: string;
    error_code?: string;
    error_description?: string;
    sb_flow_id?: string;
  }>();
  const [error, setError] = useState<string | null>(null);
  const handled = useRef('');

  useEffect(() => {
    // Cada vuelta se procesa una sola vez: el código de Google no se puede reutilizar.
    const key = `${params.code}|${params.error_code}`;
    if (handled.current === key) return;
    handled.current = key;
    setError(null);
    (async () => {
      try {
        const result = await finishGoogle({
          code: params.code,
          errorCode: params.error_code,
          errorText: params.error_description,
          flowId: params.sb_flow_id,
        });
        if (result === 'redirected') return;
        await refreshHousehold();
        router.replace('/' as Href);
      } catch (e) {
        console.warn('Error al entrar con Google', e);
        setError((e as Error).message);
      }
    })();
  }, [params.code, params.error_code, params.error_description, params.sb_flow_id, refreshHousehold]);

  return (
    <Message
      icon="logo-google"
      title={error ? 'No se pudo entrar con Google' : 'Entrando con Google'}
      text={error ?? 'Un momento...'}>
      {error ? null : <ActivityIndicator size="large" color={theme.primary} />}
      <Button title="Volver" variant="secondary" onPress={() => router.replace('/' as Href)} />
    </Message>
  );
}
