import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { dialog } from '@/components/dialog/DialogProvider';
import { FormScreen } from '@/components/FormScreen';
import { WeekHeader } from '@/components/menu/WeekHeader';
import { ScreenTitle } from '@/components/ScreenTitle';
import { FontSize, FontWeight, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  deleteReceipt,
  formatDayShort,
  formatMonth,
  formatPrice,
  formatWeekRangeShort,
  loadReceipts,
  monthStart,
  ticketQuantity,
  totalSpent,
  weeksOfMonth,
  weekStart,
  type ReceiptInfo,
} from '@/lib/data';
import { useSession } from '@/lib/session';

const message = (e: unknown) => (e instanceof Error ? e.message : 'Comprueba tu conexión.');

function Gasto({ householdId, initialWeek }: { householdId: string; initialWeek: string }) {
  const theme = useTheme();
  const [month, setMonth] = useState(() => monthStart(initialWeek));
  const [loaded, setLoaded] = useState<{ month: string; receipts: ReceiptInfo[]; error?: string } | null>(null);
  /** Ticket con las líneas desplegadas. */
  const [openId, setOpenId] = useState<string | null>(null);
  const weeks = weeksOfMonth(month);
  const current = loaded?.month === month ? loaded : null;

  const load = useCallback(async () => {
    const range = weeksOfMonth(month);
    try {
      return { month, receipts: await loadReceipts(householdId, range[0], range[range.length - 1]) };
    } catch (e) {
      return { month, receipts: [], error: message(e) };
    }
  }, [householdId, month]);

  useEffect(() => {
    let active = true;
    void load().then((result) => active && setLoaded(result));
    return () => {
      active = false;
    };
  }, [load]);

  async function confirmDelete(receipt: ReceiptInfo) {
    const ok = await dialog.confirm({
      title: '¿Borrar este ticket?',
      message: `Se quitan ${formatPrice(receipt.total)} del gasto. Lo que entró en la nevera y lo marcado en la lista se queda como está.`,
      confirmText: 'Borrar',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteReceipt(receipt.id);
      setLoaded((l) => l && { ...l, receipts: l.receipts.filter((r) => r.id !== receipt.id) });
    } catch (e) {
      void dialog.notify({ title: 'No se pudo borrar', message: message(e), mood: 'worried' });
    }
  }

  const totals = weeks.map((week) => ({ week, total: totalSpent(current?.receipts ?? [], week) }));
  const max = Math.max(...totals.map((t) => t.total));

  return (
    <FormScreen>
      <ScreenTitle>Gasto</ScreenTitle>
      <WeekHeader
        label={formatMonth(month)}
        unit="Mes"
        onPrev={() => setMonth(monthStart(month, -1))}
        onNext={() => setMonth(monthStart(month, 1))}
      />
      {!current ? (
        <ActivityIndicator size="large" color={theme.primary} />
      ) : current.error ? (
        <>
          <Text style={[styles.text, { color: theme.text }]}>{current.error}</Text>
          <Button
            title="Reintentar"
            onPress={() => {
              setLoaded(null);
              void load().then(setLoaded);
            }}
          />
        </>
      ) : (
        <>
          <Card>
            <Text style={[styles.total, { color: theme.primary }]}>Total del mes: {formatPrice(totalSpent(current.receipts))}</Text>
            {totals.map(({ week, total }) => (
              <View key={week} accessible style={styles.week}>
                <View style={styles.row}>
                  <Text style={[styles.text, { color: theme.text }]}>{formatWeekRangeShort(week)}</Text>
                  <Text style={[styles.price, { color: theme.text }]}>{formatPrice(total)}</Text>
                </View>
                <View style={[styles.track, { backgroundColor: theme.surfaceMuted }]}>
                  <View style={[styles.fill, { backgroundColor: theme.primary, width: `${max > 0 ? (total / max) * 100 : 0}%` }]} />
                </View>
              </View>
            ))}
            <Text style={[styles.hint, { color: theme.textSecondary }]}>
              Solo cuentan los tickets guardados. Cada semana va al mes en que empieza.
            </Text>
          </Card>
          <Text style={[styles.price, { color: theme.text }]}>Tickets</Text>
          {current.receipts.length === 0 ? (
            <Text style={[styles.text, { color: theme.textSecondary }]}>
              No hay ninguno este mes. Se guardan desde Lista, con «Leer un ticket».
            </Text>
          ) : null}
          {current.receipts.map((r) => {
            const open = openId === r.id;
            return (
              <Card key={r.id}>
                <View style={styles.receipt}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                    onPress={() => setOpenId(open ? null : r.id)}
                    style={styles.summary}>
                    <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={24} color={theme.textSecondary} />
                    <View style={styles.flex}>
                      <Text style={[styles.text, { color: theme.text }]}>{r.store || 'Compra'}</Text>
                      <Text style={[styles.hint, { color: theme.textSecondary }]}>{formatDayShort(r.purchasedOn)}</Text>
                    </View>
                    <Text style={[styles.price, { color: theme.text }]}>{formatPrice(r.total)}</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Borrar el ticket del ${formatDayShort(r.purchasedOn)}, ${formatPrice(r.total)}`}
                    onPress={() => void confirmDelete(r)}
                    style={styles.delete}>
                    <Ionicons name="trash-outline" size={24} color={theme.accent} />
                  </Pressable>
                </View>
                {!open ? null : r.lines.length === 0 ? (
                  <Text style={[styles.hint, { color: theme.textSecondary }]}>De este ticket solo se guardó el total.</Text>
                ) : (
                  r.lines.map((line, i) => (
                    <View key={i} accessible style={styles.row}>
                      <View style={styles.flex}>
                        <Text style={[styles.text, { color: theme.text }]}>{line.name}</Text>
                        <Text style={[styles.hint, { color: theme.textSecondary }]}>{ticketQuantity(line)}</Text>
                      </View>
                      <Text style={[styles.text, { color: theme.text }]}>{formatPrice(line.price)}</Text>
                    </View>
                  ))
                )}
              </Card>
            );
          })}
        </>
      )}
      <Button
        title="Volver"
        variant="secondary"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/lista' as Href))}
      />
    </FormScreen>
  );
}

/** Historial de gasto: total del mes, barra por semana y tickets guardados. */
export default function GastoScreen() {
  const { household } = useSession();
  const { semana } = useLocalSearchParams<{ semana?: string }>();
  if (!household) return null;
  return <Gasto householdId={household.id} initialWeek={semana ?? weekStart()} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  total: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold },
  week: { gap: Spacing.xs, paddingVertical: Spacing.xs },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.sm },
  text: { fontSize: FontSize.body },
  price: { fontSize: FontSize.body, fontWeight: FontWeight.bold },
  hint: { fontSize: FontSize.label },
  track: { height: 14, borderRadius: 7, overflow: 'hidden' },
  fill: { height: 14, borderRadius: 7 },
  receipt: { flexDirection: 'row', alignItems: 'center' },
  summary: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: TouchTarget },
  delete: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
