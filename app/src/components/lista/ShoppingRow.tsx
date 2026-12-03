import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Compact, FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fsm } from '@/lib/fontScale';
import { detailLine, formatPrice, type ShoppingEntry } from '@/lib/data';

type Props = {
  entry: ShoppingEntry;
  onToggle: () => void;
  onLongPress: () => void;
  /** Solo se usa en las cosas sueltas. */
  onPrice: () => void;
};

/** Fila compacta de la lista: casilla redonda, producto, detalle y precio. Tocar tacha (solo el nombre; el resto se atenúa). */
export function ShoppingRow({ entry, onToggle, onLongPress, onPrice }: Props) {
  const theme = useTheme();
  const detail = detailLine(entry);
  const done = entry.checked;
  return (
    <View
      style={[
        styles.row,
        { backgroundColor: theme.surface, borderColor: theme.border },
        done && { backgroundColor: theme.surfaceMuted },
      ]}>
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={`${entry.name}${detail ? `. ${detail}` : ''}`}
      accessibilityHint="Toca para tachar. Mantén pulsado para borrar."
      onPress={onToggle}
      onLongPress={onLongPress}
      delayLongPress={500}
      style={({ pressed }) => [styles.main, pressed && styles.pressed]}>
      <View
        style={[
          styles.circle,
          { borderColor: theme.primary },
          done && { backgroundColor: theme.primary },
        ]}>
        {done ? <Ionicons name="checkmark" size={fsm(18)} color={theme.onPrimary} /> : null}
      </View>
      <View style={[styles.texts, done && styles.dim]}>
        <Text
          style={[styles.name, { color: theme.text }, done && styles.struck]}
          numberOfLines={2}>
          {entry.name}
        </Text>
        {detail ? (
          <Text style={[styles.detail, { color: theme.textSecondary }, done && styles.dim]} numberOfLines={1}>{detail}</Text>
        ) : null}
      </View>
      {entry.kind === 'product' ? (
        <Text style={[styles.price, { color: theme.text }, done && styles.dim]}>
          {formatPrice(entry.price)}
        </Text>
      ) : null}
    </Pressable>
      {/* Hermano y no hijo: así el lector de pantalla puede llegar a él. */}
      {entry.kind === 'custom' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            entry.price ? `Cambiar el precio de ${entry.name}: ${formatPrice(entry.price)}` : `Poner precio a ${entry.name}`
          }
          onPress={onPrice}
          style={({ pressed }) => [styles.priceButton, pressed && styles.pressed]}>
          <Text
            style={[styles.price, { color: entry.price ? theme.text : theme.primary }, done && styles.dim]}>
            {entry.price ? formatPrice(entry.price) : 'Poner precio'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: Compact.row,
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: Radius.md,
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md - 2,
    paddingHorizontal: Compact.pad,
    paddingVertical: Compact.rowV,
  },
  priceButton: { justifyContent: 'center', paddingHorizontal: Compact.pad },
  pressed: { opacity: 0.8 },
  circle: {
    width: fsm(28),
    height: fsm(28),
    borderRadius: 20,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, gap: 0 },
  name: { fontSize: FontSize.body + 1, fontWeight: FontWeight.bold },
  detail: { fontSize: FontSize.label - 1 },
  price: { fontSize: FontSize.body, fontWeight: FontWeight.bold },
  struck: { textDecorationLine: 'line-through' },
  dim: { opacity: 0.55 },
});
