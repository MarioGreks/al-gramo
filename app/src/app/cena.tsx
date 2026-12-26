import { Redirect, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { Screen } from '@/components/Screen';
import { useTheme } from '@/hooks/use-theme';
import { findTodayDinner } from '@/lib/data/menus';
import { useSession } from '@/lib/session';

/** Acceso «Cena de hoy» del icono: abre su receta, o el Menú si hoy no hay cena o no hay conexión. */
export default function CenaScreen() {
  const theme = useTheme();
  const { household } = useSession();
  const householdId = household?.id;
  const [target, setTarget] = useState<string | null>(null);

  useEffect(() => {
    if (!householdId) return;
    let alive = true;
    void findTodayDinner(householdId)
      .catch(() => null)
      .then((id) => alive && setTarget(id ? `/receta/${id}` : '/'));
    return () => {
      alive = false;
    };
  }, [householdId]);

  if (!householdId) return <Redirect href={'/' as Href} />;
  if (target) return <Redirect href={target as Href} />;
  return (
    <Screen style={styles.center}>
      <ActivityIndicator size="large" color={theme.primary} />
    </Screen>
  );
}

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } });
