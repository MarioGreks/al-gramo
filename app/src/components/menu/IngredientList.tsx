import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { FontSize, FontWeight, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { IngredientLine } from '@/lib/recipeAmounts';

/** Ingredientes con cantidad; un ✓ verde indica que ya hay suficiente en la nevera. */
export function IngredientList({ lines }: { lines: IngredientLine[] }) {
  const theme = useTheme();
  return (
    <View style={styles.list}>
      {lines.map((l) => (
        <View key={l.ingredientId} style={[styles.row, { borderBottomColor: theme.border }]}>
          <View style={styles.check}>
            {l.covered ? (
              <Ionicons name="checkmark-circle" size={28} color={theme.primary} accessibilityLabel="Ya lo tenéis" />
            ) : null}
          </View>
          <Text style={[styles.name, { color: theme.text }]}>
            {l.name}
            {l.optional ? <Text style={{ color: theme.textSecondary }}> (opcional)</Text> : null}
          </Text>
          <Text style={[styles.amount, { color: theme.text }]}>{l.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 0 },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderBottomWidth: 1,
    paddingVertical: Spacing.sm,
  },
  check: { width: 30, alignItems: 'center' },
  name: { flex: 1, fontSize: FontSize.bodyLarge },
  amount: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold },
});
