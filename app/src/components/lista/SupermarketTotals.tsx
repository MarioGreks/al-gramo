import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { FontSize, FontWeight, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { compareSupermarkets, formatPrice, type ShoppingEntry, type SupermarketTotal } from '@/lib/data';

/** Lo que costaría la misma lista en cada súper. No se muestra si no hay al menos dos que comparar. */
export function SupermarketTotals({ entries }: { entries: ShoppingEntry[] }) {
  const theme = useTheme();
  const [totals, setTotals] = useState<SupermarketTotal[]>([]);
  // Tachar una línea no cambia la comparación: solo se recalcula si cambian los ingredientes.
  const key = entries
    .filter((e) => e.kind !== 'custom')
    .map((e) => `${e.ingredientId}:${e.neededAmount}`)
    .sort()
    .join();

  useEffect(() => {
    let active = true;
    compareSupermarkets(entries)
      .then((result) => active && setTotals(result))
      .catch((e) => console.warn('No se pudo comparar la lista entre súpers', e));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` resume lo que usa de `entries`
  }, [key]);

  if (totals.length < 2) return null;
  return (
    <Card>
      <Text style={[styles.title, { color: theme.text }]}>La misma lista en cada súper</Text>
      {totals.map((t) => (
        <View key={t.slug} accessible style={styles.row}>
          <Text style={[styles.name, { color: theme.text }]}>
            {t.name}
            {t.missing > 0 ? (
              <Text style={[styles.note, { color: theme.textSecondary }]}>
                {t.missing === 1 ? ' · falta 1 producto' : ` · faltan ${t.missing} productos`}
              </Text>
            ) : null}
          </Text>
          <Text style={[styles.price, { color: t.best ? theme.primary : theme.text }]}>
            {t.best ? '✓ ' : ''}
            {formatPrice(t.total)}
          </Text>
        </View>
      ))}
      <Text style={[styles.note, { color: theme.textSecondary }]}>Sin contar lo que habéis añadido a mano.</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: FontSize.label, fontWeight: FontWeight.bold },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.sm },
  name: { flex: 1, fontSize: FontSize.body },
  price: { fontSize: FontSize.body, fontWeight: FontWeight.bold },
  note: { fontSize: FontSize.label - 1 },
});
