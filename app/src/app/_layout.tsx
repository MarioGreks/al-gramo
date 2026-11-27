import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, Text, useColorScheme } from 'react-native';

import { Button } from '@/components/Button';
import { Message } from '@/components/Message';
import { Screen } from '@/components/Screen';
import { FontSize, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { SessionProvider, useSession } from '@/lib/session';

/** Puerta de entrada: decide qué se ve según el estado de la sesión y del hogar. */
function Gate() {
  const { status, household, retry } = useSession();
  const theme = useTheme();

  if (status === 'not-configured') {
    return (
      <Message
        icon="construct-outline"
        title="Falta configurar Supabase"
        text="La app necesita conectarse a su base de datos. Rellena EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY en el archivo app/.env (hay una guía en docs/CONFIGURAR-SUPABASE.md) y reinicia la app con «npx expo start»."
      />
    );
  }

  if (status === 'error') {
    return (
      <Message
        icon="cloud-offline-outline"
        title="No hemos podido conectar"
        text="Comprueba que tienes internet e inténtalo de nuevo.">
        <Button title="Reintentar" onPress={retry} />
      </Message>
    );
  }

  if (status === 'loading') {
    return (
      <Screen style={styles.center}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={[styles.loading, { color: theme.textSecondary }]}>Un momento...</Text>
      </Screen>
    );
  }

  const hasHousehold = household !== null;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={hasHousehold}>
        <Stack.Screen name="(tabs)" />
      </Stack.Protected>
      <Stack.Protected guard={!hasHousehold}>
        <Stack.Screen name="bienvenida" />
        <Stack.Screen name="unirse" />
      </Stack.Protected>
      <Stack.Screen name="persona/[id]" />
    </Stack>
  );
}

export default function RootLayout() {
  const scheme = useColorScheme();
  return (
    <SessionProvider>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Gate />
    </SessionProvider>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  loading: { fontSize: FontSize.bodyLarge },
});
