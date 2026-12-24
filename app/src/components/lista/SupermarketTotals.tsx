import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { Card } from '@/components/Card';
import { FontSize, FontWeight, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { compareSupermarkets, formatPrice, type ShoppingEntry, type SupermarketTotal } from '@/lib/data';

type Props = {
  entries: ShoppingEntry[];
  /** Id del súper de la semana. */
  selectedId: string | undefined;
  disabled: boolean;
  onSelect: (supermarketId: string) => void;
};

/** Lo que costaría la misma lista en cada súper, para elegir dónde se compra. No se muestra si no hay al menos dos. */
export function SupermarketTotals({ entries, selectedId, disabled, onSelect }: Props) {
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
      <Text style={[styles.title, { color: theme.text }]}>¿Dónde compráis esta semana?</Text>
      {totals.map((t) => (
        <Pressable
          key={t.slug}
          accessibilityRole="radio"
          accessibilityState={{ checked: t.id === selectedId, disabled }}
          disabled={disabled}
          onPress={() => (t.id === selectedId ? undefined : onSelect(t.id))}
          style={styles.row}>
          <Ionicons
            name={t.id === selectedId ? 'radio-button-on' : 'radio-button-off'}
            size={24}
            color={t.id === selectedId ? theme.primary : theme.borderStrong}
          />
          <Text style={[styles.name, { color: theme.text }]}>
            {t.name}
            {t.best ? <Text style={[styles.note, { color: theme.primary }]}> · mejor opción</Text> : null}
            {t.missing > 0 ? (
              <Text style={[styles.note, { color: theme.textSecondary }]}>
                {t.missing === 1 ? ' · falta 1 producto' : ` · faltan ${t.missing} productos`}
              </Text>
            ) : null}
          </Text>
          <Text style={[styles.price, { color: t.best ? theme.primary : theme.text }]}>
            {formatPrice(t.total)}
          </Text>
        </Pressable>
      ))}
      <Text style={[styles.note, { color: theme.textSecondary }]}>Al cambiar se rehace la lista; lo tachado se queda. Los precios no cuentan lo añadido a mano.</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: FontSize.label, fontWeight: FontWeight.bold },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  name: { flex: 1, fontSize: FontSize.body },
  price: { fontSize: FontSize.body, fontWeight: FontWeight.bold },
  note: { fontSize: FontSize.label - 1 },
});
