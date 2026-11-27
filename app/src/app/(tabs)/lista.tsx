import { router, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Alert, Dimensions, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedKeyboard, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { AddItemBar } from '@/components/lista/AddItemBar';
import { ListSummary } from '@/components/lista/ListSummary';
import { ShoppingSections } from '@/components/lista/ShoppingSections';
import { WeekHeader } from '@/components/menu/WeekHeader';
import { PucheritoEmpty } from '@/components/pucherito/PucheritoEmpty';
import { usePucherito } from '@/components/pucherito/PucheritoProvider';
import { Screen } from '@/components/Screen';
import { ScreenTitle } from '@/components/ScreenTitle';
import { Compact, FontSize, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { addDays, formatWeekRangeShort, summarize, weekStart, type ShoppingEntry } from '@/lib/data';
import { compraTerminada, errorConexion, listaHecha, vacioLista } from '@/lib/pucherito/frases';
import { useSession } from '@/lib/session';
import { useShoppingList } from '@/lib/useShoppingList';

function ListaContent({ householdId, userId }: { householdId: string; userId: string }) {
  const theme = useTheme();
  const { say } = usePucherito();
  const [week, setWeek] = useState(() => weekStart());
  const { data, error, load, toggle, generate, addCustom, remove, clear } = useShoppingList(householdId, userId, week);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  // Estado "todo tachado" anterior (null = aún sin datos): la celebración solo salta al cambiar.
  const wasDone = useRef<boolean | null>(null);

  // Teclado: el hueco inferior sigue la animación del teclado en el hilo de UI (sube y baja suave).
  // Se descuenta lo que ya hay debajo de la pantalla (barra de pestañas).
  const keyboard = useAnimatedKeyboard();
  const belowScreen = useSharedValue(0);
  const wrapRef = useRef<ComponentRef<typeof View>>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const keyboardPad = useAnimatedStyle(() => ({
    paddingBottom: Math.max(0, keyboard.height.value - belowScreen.value),
  }));
  const measureBelow = () =>
    wrapRef.current?.measureInWindow((_x: number, y: number, _w: number, h: number) => {
      belowScreen.value = Math.max(0, Dimensions.get('screen').height - (y + h));
    });
  // Al tocar el campo de "Añadir algo suelto", baja sola hasta él cuando el teclado ya está fuera.
  const scrollToInput = () => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 320);

  const summary = data ? summarize(data.entries) : null;
  const allDone = summary?.allDone ?? null;
  const total = summary?.total ?? 0;

  useEffect(() => {
    wasDone.current = null;
  }, [week]);

  useEffect(() => {
    if (allDone === null) return;
    if (wasDone.current === false && allDone) say(compraTerminada(total), 'celebrate');
    wasDone.current = allDone;
  }, [allDone, total, say]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  function alertError(e: unknown) {
    Alert.alert('No se pudo completar', e instanceof Error ? e.message : 'Inténtalo de nuevo.');
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch (e) {
      alertError(e);
    }
    setBusy(false);
  }

  async function makeList() {
    const result = await generate();
    say(listaHecha(result.total), 'celebrate');
  }

  function confirmRemake() {
    Alert.alert(
      '¿Rehacer la lista?',
      'Se volverá a calcular lo que falta. Lo que ya habéis tachado se queda como está.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Rehacer', onPress: () => void run(makeList) },
      ],
    );
  }

  function confirmClear() {
    Alert.alert(
      '¿Vaciar la lista?',
      'Se borra toda la lista de esta semana, también lo tachado. Lo que ya está en la nevera se queda.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Vaciar', style: 'destructive', onPress: () => void run(clear) },
      ],
    );
  }

  function confirmDelete(entry: ShoppingEntry) {
    Alert.alert('¿Borrar de la lista?', entry.name, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => void run(() => remove(entry)) },
    ]);
  }

  if (error && !data) {
    return (
      <Screen>
        <PucheritoEmpty text={errorConexion} mood="worried">
          <Button title="Reintentar" onPress={() => void load()} />
        </PucheritoEmpty>
      </Screen>
    );
  }

  if (!data || !summary) {
    return (
      <Screen style={styles.center}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={[styles.loading, { color: theme.textSecondary }]}>Cargando la lista...</Text>
      </Screen>
    );
  }

  const hasList = data.entries.length > 0;
  const done = data.entries.filter((e) => e.kind !== 'missing' && e.checked).length;

  return (
    <Screen>
      <View ref={wrapRef} style={styles.flex} onLayout={measureBelow}>
      <Animated.View style={[styles.flex, keyboardPad]}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}>
        <ScreenTitle>Lista</ScreenTitle>
        <WeekHeader
          label={formatWeekRangeShort(week)}
          onPrev={() => setWeek(addDays(week, -7))}
          onNext={() => setWeek(addDays(week, 7))}
        />
        {!data.hasMenu && !hasList ? (
          <View style={styles.empty}>
            <PucheritoEmpty text={`${vacioLista} Primero hay que preparar el menú.`}>
              <Button title="Ir al menú" onPress={() => router.navigate('/' as Href)} />
            </PucheritoEmpty>
          </View>
        ) : !hasList ? (
          <View style={styles.empty}>
            <PucheritoEmpty text="Ya hay menú. Hago la lista al gramo con los productos de Mercadona.">
              <Button title="Hacer la lista de la compra" onPress={() => void run(makeList)} loading={busy} />
            </PucheritoEmpty>
          </View>
        ) : (
          <>
            <ListSummary summary={summary} done={done} />
            <ShoppingSections
              entries={data.entries}
              onToggle={(e) => void toggle(e).catch(alertError)}
              onLongPress={confirmDelete}
            />
            <AddItemBar onAdd={addCustom} onFocus={scrollToInput} />
            <Button title="Rehacer la lista" variant="secondary" onPress={confirmRemake} loading={busy} />
            <Button title="Vaciar la lista" variant="text" onPress={confirmClear} disabled={busy} />
          </>
        )}
        {data.hasMenu && !hasList ? <AddItemBar onAdd={addCustom} onFocus={scrollToInput} /> : null}
      </ScrollView>
      </Animated.View>
      </View>
    </Screen>
  );
}

export default function ListaScreen() {
  const { household, userId } = useSession();
  if (!household || !userId) return null;
  return <ListaContent householdId={household.id} userId={userId} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: Compact.gap + 2, paddingBottom: Spacing.xl },
  center: { alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  loading: { fontSize: FontSize.bodyLarge },
  empty: { gap: Spacing.lg, paddingVertical: Spacing.xl },
});
