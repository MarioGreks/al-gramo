import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { Compact, FontSize, FontWeight, Spacing } from '@/constants/theme';
import { fs } from '@/lib/fontScale';
import { useTheme } from '@/hooks/use-theme';
import type { IngredientLine } from '@/lib/recipeAmounts';

/**
 * Ingredientes con cantidad. Arriba, la leyenda "✓ lo tienes en casa"; lo que falta lleva una
 * etiqueta suave "falta". Las unidades sueltas ya llevan el nombre en la cantidad ("2 huevos").
 */
export function IngredientList({ lines }: { lines: IngredientLine[] }) {
  const theme = useTheme();
  return (
    <View style={styles.list}>
      <View style={styles.legend}>
        <Ionicons name="checkmark-circle" size={18} color={theme.primary} />
        <Text style={[styles.legendText, { color: theme.textSecondary }]}>lo tienes en casa</Text>
      </View>
      {lines.map((l) => {
        const byUnit = l.unit === 'ud';
        return (
          <View key={l.ingredientId} style={[styles.row, { borderBottomColor: theme.border }]}>
            <View style={styles.check}>
              {l.covered ? (
                <Ionicons name="checkmark-circle" size={26} color={theme.primary} accessibilityLabel="Ya lo tenéis" />
              ) : (
                <View style={[styles.missing, { backgroundColor: theme.accentSoft }]}>
                  <Text style={[styles.missingText, { color: theme.accent }]}>falta</Text>
                </View>
              )}
            </View>
            <Text style={[styles.name, { color: theme.text }]} numberOfLines={3}>
              {byUnit ? l.label : l.name}
              {l.optional ? <Text style={{ color: theme.textSecondary }}> (opcional)</Text> : null}
            </Text>
            {byUnit ? null : <Text style={[styles.amount, { color: theme.text }]}>{l.label}</Text>}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 0, paddingRight: Spacing.sm },
  legend: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, paddingBottom: Spacing.xs },
  legendText: { fontSize: FontSize.label - 1 },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderBottomWidth: 1,
    paddingVertical: Compact.rowV,
  },
  check: { width: 48, alignItems: 'center' },
  missing: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1, opacity: 0.8 },
  missingText: { fontSize: fs(13), fontWeight: FontWeight.semibold },
  name: { flex: 1, flexShrink: 1, fontSize: FontSize.body + 1 },
  amount: { flexShrink: 0, fontSize: FontSize.body + 1, fontWeight: FontWeight.bold, textAlign: 'right' },
});
