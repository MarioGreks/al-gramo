import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Button } from '@/components/Button';
import { dialog } from '@/components/dialog/DialogProvider';
import { FontSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { startGoogle } from '@/lib/google';
import { supabase } from '@/lib/supabase';

/** Botón «Entrar con Google», o la cuenta con la que ya se ha entrado. */
export function GoogleAccount() {
  const theme = useTheme();
  const [account, setAccount] = useState<string | null>(null);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      setAccount(user && !user.is_anonymous ? (user.email ?? 'tu cuenta') : null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function enter() {
    try {
      await startGoogle();
    } catch (e) {
      void dialog.notify({ title: 'No se pudo entrar con Google', message: (e as Error).message, mood: 'worried' });
    }
  }

  if (account) {
    return <Text style={[styles.text, { color: theme.textSecondary }]}>Cuenta de Google: {account}</Text>;
  }
  return <Button title="Entrar con Google" variant="secondary" onPress={() => void enter()} />;
}

const styles = StyleSheet.create({ text: { fontSize: FontSize.label, textAlign: 'center' } });
