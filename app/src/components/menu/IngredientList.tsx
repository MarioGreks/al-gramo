import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Compact, FontSize, FontWeight, Spacing } from '@/constants/theme';
import { fs } from '@/lib/fontScale';
import { useTheme } from '@/hooks/use-theme';
import type { IngredientLine } from '@/lib/recipeAmounts';

/**
 * Ingredientes con cantidad. Arriba, la leyenda "✓ lo tienes en casa"; lo que falta lleva una
 * etiqueta suave "falta" y, si hay algo en la nevera, "faltan 120 g" bajo el nombre. Con
 * `onPressMissing`, tocar una fila que falta lleva a añadirla a la nevera. Las unidades sueltas ya llevan el nombre en la cantidad ("2 huevos").
 */
export function IngredientList({
  lines,
  onPressMissing,
}: {
  lines: IngredientLine[];
  onPressMissing?: (ingredientId: string) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.list}>
      <View style={styles.legend}>
        <Ionicons name="checkmark-circle" size={18} color={theme.primary} />
        <Text style={[styles.legendText, { color: theme.textSecondary }]}>lo tienes en casa</Text>
      </View>
      {lines.map((l) => {
        const byUnit = l.unit === 'ud';
        const tappable = !l.covered && !!onPressMissing;
        const partial = !l.covered && l.missing > 0 && l.missing < l.amount;
        const content = (
          <>
            <View style={styles.check}>
              {l.covered ? (
                <Ionicons name="checkmark-circle" size={26} color={theme.primary} accessibilityLabel="Ya lo tenéis" />
              ) : (
                <View style={[styles.missing, { backgroundColor: theme.accentSoft }]}>
                  <Text style={[styles.missingText, { color: theme.accent }]}>falta</Text>
                </View>
              )}
            </View>
            <View style={styles.nameBox}>
              <Text style={[styles.name, { color: theme.text }]} numberOfLines={3}>
                {byUnit ? l.label : l.name}
                {l.optional ? <Text style={{ color: theme.textSecondary }}> (opcional)</Text> : null}
              </Text>
              {partial ? (
                <Text style={[styles.partial, { color: theme.accent }]}>faltan {l.missingLabel}</Text>
              ) : null}
            </View>
            {byUnit ? null : <Text style={[styles.amount, { color: theme.text }]}>{l.label}</Text>}
            {tappable ? <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} /> : null}
          </>
        );
        return tappable ? (
          <Pressable
            key={l.ingredientId}
            accessibilityRole="button"
            accessibilityLabel={`Añadir ${l.name.toLowerCase()} a la nevera`}
            onPress={() => onPressMissing(l.ingredientId)}
            style={[styles.row, { borderBottomColor: theme.border }]}>
            {content}
          </Pressable>
        ) : (
          <View key={l.ingredientId} style={[styles.row, { borderBottomColor: theme.border }]}>
            {content}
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
  nameBox: { flex: 1, flexShrink: 1 },
  name: { fontSize: FontSize.body + 1 },
  partial: { fontSize: FontSize.label - 1, fontWeight: FontWeight.semibold },
  amount: { flexShrink: 0, fontSize: FontSize.body + 1, fontWeight: FontWeight.bold, textAlign: 'right' },
});
