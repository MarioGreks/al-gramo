import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { dialog } from '@/components/dialog/DialogProvider';
import { KeyboardAwareScrollView } from '@/components/KeyboardAwareScrollView';
import { AddItemBar } from '@/components/lista/AddItemBar';
import { ListSummary } from '@/components/lista/ListSummary';
import { PriceModal } from '@/components/lista/PriceModal';
import { StickySummary } from '@/components/lista/StickySummary';
import { ShoppingSections } from '@/components/lista/ShoppingSections';
import { SupermarketTotals } from '@/components/lista/SupermarketTotals';
import { TicketModal } from '@/components/lista/TicketModal';
import { WeekSpend } from '@/components/lista/WeekSpend';
import { WeekHeader } from '@/components/menu/WeekHeader';
import { PucheritoEmpty } from '@/components/pucherito/PucheritoEmpty';
import { usePucherito } from '@/components/pucherito/PucheritoProvider';
import { Screen } from '@/components/Screen';
import { TitleWithAction } from '@/components/TitleWithAction';
import { Compact, FontSize, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { addDays, formatWeekRangeShort, saveReceipt, summarize, weekStart, type ShoppingEntry } from '@/lib/data';
import { compraTerminada, errorConexion, listaHecha, ticketGuardado, vacioLista } from '@/lib/pucherito/frases';
import type { Ticket } from '@/lib/data/ticket';
import type { TicketLine } from '@/lib/data/ticketMatch';
import { useSession } from '@/lib/session';
import { useTicketPhoto } from '@/lib/useFridgePhoto';
import { useShoppingList } from '@/lib/useShoppingList';

function ListaContent({ householdId }: { householdId: string }) {
  const theme = useTheme();
  const { say } = usePucherito();
  const [week, setWeek] = useState(() => weekStart());
  const { data, error, load, toggle, generate, chooseSupermarket, addCustom, setPrice, remove, clear } = useShoppingList(householdId, week);
  const ticket = useTicketPhoto();
  const { start: startTicket } = ticket;
  const { accion } = useLocalSearchParams<{ accion?: string }>();
  /** Sube cuando hay que poner el cursor en «Añadir algo suelto». */
  const [focusAdd, setFocusAdd] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  /** Cambia para volver a leer el gasto de la semana. */
  const [spendKey, setSpendKey] = useState(0);
  const [pricing, setPricing] = useState<ShoppingEntry | null>(null);
  // Estado "todo tachado" anterior (null = aún sin datos): la celebración solo salta al cambiar.
  const wasDone = useRef<boolean | null>(null);

  // Posición del scroll (hilo de UI) y punto a partir del cual la tarjeta de resumen sale de la vista.
  const scrollY = useSharedValue(0);
  const summaryEnd = useSharedValue(0);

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

  // Accesos del icono (/lista?accion=anadir o ticket): se hacen una vez, sobre la semana actual y con la lista cargada.
  const ready = !!data;
  useEffect(() => {
    if (!accion) return;
    // Se aplaza un instante para no cambiar el estado de forma síncrona dentro del efecto.
    const timer = setTimeout(() => {
      if (week !== weekStart()) return setWeek(weekStart());
      if (!ready) return;
      router.setParams({ accion: undefined });
      if (accion === 'ticket') void startTicket('camera');
      else if (accion === 'anadir') setFocusAdd((n) => n + 1);
    }, 0);
    return () => clearTimeout(timer);
  }, [accion, ready, week, startTicket]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    setSpendKey((k) => k + 1);
    await load();
    setRefreshing(false);
  }, [load]);

  function alertError(e: unknown) {
    void dialog.notify({
      title: 'No se pudo completar',
      message: e instanceof Error ? e.message : 'Inténtalo de nuevo.',
      mood: 'worried',
    });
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

  async function saveTicket(read: Ticket, spent: number, stored: TicketLine[]) {
    try {
      await saveReceipt(householdId, week, read, spent, stored, data?.entries ?? []);
      say(ticketGuardado(spent), 'celebrate');
      setSpendKey((k) => k + 1);
    } catch (e) {
      alertError(e);
      throw e;
    } finally {
      // También si falla: puede que otro móvil haya cambiado la lista.
      await load();
    }
  }

  async function confirmRemake() {
    const ok = await dialog.confirm({
      title: '¿Rehacer la lista?',
      message: 'Volveremos a calcular lo que falta. Lo que ya habéis tachado se queda como está.',
      confirmText: 'Rehacer',
      mood: 'thinking',
    });
    if (ok) void run(makeList);
  }

  async function confirmClear() {
    const ok = await dialog.confirm({
      title: '¿Vaciar la lista?',
      message: 'Se borra toda la lista de esta semana, también lo tachado. Lo que ya está en la nevera se queda.',
      confirmText: 'Vaciar',
      destructive: true,
    });
    if (ok) void run(clear);
  }

  async function confirmDelete(entry: ShoppingEntry) {
    const ok = await dialog.confirm({
      title: '¿Borrar de la lista?',
      message: entry.name,
      confirmText: 'Borrar',
      destructive: true,
    });
    if (ok) void run(() => remove(entry));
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
  const supermarket = data.supermarket?.name ?? 'Mercadona';
  const done = data.entries.filter((e) => e.kind !== 'missing' && e.checked).length;

  return (
    <Screen>
      <View style={styles.flex}>
        <KeyboardAwareScrollView
          scrollY={scrollY}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}>
          <TitleWithAction
            title="Lista"
            action="Leer un ticket"
            icon="receipt-outline"
            onPress={() => void ticket.start('camera')}
          />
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
              <PucheritoEmpty text={`Ya hay menú. Hago la lista al gramo con los productos de ${supermarket}.`}>
                <Button title="Hacer la lista de la compra" onPress={() => void run(makeList)} loading={busy} />
              </PucheritoEmpty>
            </View>
          ) : (
            <>
              <View
                onLayout={(e) => {
                  const { y, height } = e.nativeEvent.layout;
                  summaryEnd.value = y + height;
                }}>
                <ListSummary summary={summary} done={done} supermarket={supermarket} />
              </View>
              <SupermarketTotals
                entries={data.entries}
                selectedId={data.supermarket?.id}
                disabled={busy}
                onSelect={(id) => void run(() => chooseSupermarket(id))}
              />
              <ShoppingSections
                entries={data.entries}
                supermarket={supermarket}
                onToggle={(e) => void toggle(e).catch(alertError)}
                onLongPress={confirmDelete}
                onPrice={setPricing}
              />
              <AddItemBar onAdd={addCustom} focusRequest={focusAdd} />
              <Button title="Rehacer la lista" variant="secondary" onPress={confirmRemake} loading={busy} />
              <Button title="Vaciar la lista" variant="text" onPress={confirmClear} disabled={busy} />
            </>
          )}
          {data.hasMenu && !hasList ? <AddItemBar onAdd={addCustom} focusRequest={focusAdd} /> : null}
          <WeekSpend key={spendKey} householdId={householdId} week={week} />
        </KeyboardAwareScrollView>
        {hasList ? <StickySummary summary={summary} done={done} scrollY={scrollY} threshold={summaryEnd} /> : null}
      </View>
      <TicketModal
        phase={ticket.phase}
        ticket={ticket.result}
        error={ticket.error}
        week={week}
        entries={data.entries}
        onSave={saveTicket}
        onRetry={() => void ticket.start('camera')}
        onLibrary={() => void ticket.start('library')}
        onGemini={() => void ticket.sendToGemini()}
        onClose={ticket.reset}
      />
      <PriceModal
        entry={pricing}
        onSave={(entry, price) =>
          setPrice(entry, price).catch((e) => {
            alertError(e);
            throw e;
          })
        }
        onClose={() => setPricing(null)}
      />
    </Screen>
  );
}

export default function ListaScreen() {
  const { household, userId } = useSession();
  if (!household || !userId) return null;
  return <ListaContent householdId={household.id} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: Compact.gap + 2, paddingBottom: Spacing.xl },
  center: { alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  loading: { fontSize: FontSize.bodyLarge },
  empty: { gap: Spacing.lg, paddingVertical: Spacing.xl },
});
