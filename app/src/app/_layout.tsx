import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { ActivityIndicator, AppState, StyleSheet, Text, useColorScheme } from 'react-native';

import { AppUpdateWatcher } from '@/components/AppUpdateWatcher';
import { Button } from '@/components/Button';
import { DialogProvider } from '@/components/dialog/DialogProvider';
import { Message } from '@/components/Message';
import { NewApkNotice } from '@/components/NewApkNotice';
import { PucheritoProvider } from '@/components/pucherito/PucheritoProvider';
import { Screen } from '@/components/Screen';
import { FontSize, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { SessionProvider, useSession } from '@/lib/session';
import { refreshWidgets } from '@/widgets/refreshWidgets';

/** Puerta de entrada: decide qué se ve según el estado de la sesión y del hogar. */
function Gate() {
  const { status, retry, household } = useSession();
  const theme = useTheme();
  const householdId = household?.id;

  // Los widgets se ponen al día al abrir, al cambiar de hogar y al salir de la app.
  useEffect(() => {
    if (status !== 'ready') return;
    void refreshWidgets();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') void refreshWidgets();
    });
    return () => sub.remove();
  }, [status, householdId]);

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

  // Cada pantalla redirige según haya hogar o no (ver (tabs)/_layout, bienvenida y unirse).
  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function RootLayout() {
  const scheme = useColorScheme();
  const theme = useTheme();
  // Fondo de la ventana con el color del tema: si el sistema deja ver algo por detrás
  // (barras del sistema, al cerrar una hoja), se ve oscuro/crema y no una banda blanca.
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(theme.background).catch(() => {});
  }, [theme.background]);
  // Tema de navegación con NUESTROS colores: el fondo que se transparenta durante las
  // transiciones entre pantallas es el del tema (antes era gris claro por defecto).
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: theme.background,
      card: theme.surface,
      text: theme.text,
      border: theme.border,
      primary: theme.primary,
    },
  };
  return (
    <ThemeProvider value={navTheme}>
    <SessionProvider>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <PucheritoProvider>
        <DialogProvider>
          <Gate />
          <AppUpdateWatcher />
          <NewApkNotice />
        </DialogProvider>
      </PucheritoProvider>
    </SessionProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  loading: { fontSize: FontSize.bodyLarge },
});
