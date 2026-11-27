import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Compact, FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatPantryAmount, groupNevera, type NeveraItem } from '@/lib/data';

function NeveraRow({ item, onPress }: { item: NeveraItem; onPress: () => void }) {
  const theme = useTheme();
  const amount = formatPantryAmount(item.amount, item.unit);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.name}: ${amount}`}
      accessibilityHint="Toca para corregir la cantidad."
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: theme.surface, borderColor: theme.border },
        pressed && styles.pressed,
      ]}>
      <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
        {item.name}
      </Text>
      <Text style={[styles.amount, { color: theme.primary }]} numberOfLines={1}>
        {amount}
      </Text>
    </Pressable>
  );
}

/** Lo que hay en la nevera agrupado por pasillo (mismo orden que la Lista). Tocar una fila la corrige. */
export function NeveraSections({ items, onPick }: { items: NeveraItem[]; onPick: (item: NeveraItem) => void }) {
  const theme = useTheme();
  return (
    <View style={styles.all}>
      {groupNevera(items).map((g) => (
        <View key={g.key} style={styles.section}>
          <Text style={[styles.title, { color: theme.text }]}>{g.label}</Text>
          {g.items.map((i) => (
            <NeveraRow key={i.ingredientId} item={i} onPress={() => onPick(i)} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: Spacing.md },
  section: { gap: Compact.gap },
  title: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold, paddingTop: Spacing.xs },
  row: {
    minHeight: Compact.row,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Compact.pad + 2,
    paddingVertical: Compact.rowV,
  },
  pressed: { opacity: 0.8 },
  name: { flex: 1, fontSize: FontSize.body + 1, fontWeight: FontWeight.bold },
  amount: { flexShrink: 0, fontSize: FontSize.body + 1, fontWeight: FontWeight.bold },
});
