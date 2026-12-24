import { StyleSheet, Text, View } from 'react-native';

import { Compact, FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatPrice, type ShoppingSummary } from '@/lib/data';

type Props = { summary: ShoppingSummary; done: number; supermarket: string };

/** Barra compacta: importe en el carro y pendiente, progreso verde y total pequeño. */
export function ListSummary({ summary, done, supermarket }: Props) {
  const theme = useTheme();
  const { count, total, checkedTotal, pendingTotal } = summary;
  const progress = count > 0 ? Math.min(1, done / count) : 0;
  return (
    <View
      accessibilityLabel={`${done} de ${count} comprados. En el carro ${formatPrice(checkedTotal)}. Falta ${formatPrice(pendingTotal)}.`}
      style={[styles.bar, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.amounts}>
        <Text style={[styles.main, { color: theme.primary }]}>En el carro: {formatPrice(checkedTotal)}</Text>
        <Text style={[styles.main, { color: theme.text }]}>Falta: {formatPrice(pendingTotal)}</Text>
      </View>
      <View style={[styles.track, { backgroundColor: theme.surfaceMuted }]}>
        <View style={[styles.fill, { backgroundColor: theme.primary, width: `${Math.round(progress * 100)}%` }]} />
      </View>
      <Text style={[styles.small, { color: theme.textSecondary }]}>
        {done} de {count} · Total unos {formatPrice(total)} · {supermarket}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderWidth: 1, borderRadius: Radius.md, padding: Compact.pad, gap: Spacing.sm },
  amounts: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.sm, flexWrap: 'wrap' },
  main: { fontSize: FontSize.body, fontWeight: FontWeight.bold },
  track: { height: 10, borderRadius: 5, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5 },
  small: { fontSize: FontSize.label - 1 },
});
