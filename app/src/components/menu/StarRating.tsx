import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FontSize, FontWeight, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { RatingSummary } from '@/lib/data';
import { fsm } from '@/lib/fontScale';

type StarRatingProps = {
  summary?: RatingSummary;
  onRate: (stars: number) => void;
  onClear: () => void;
  disabled?: boolean;
};

/** Texto de la media del hogar: «Media del hogar: 4,3 ★ · 2 votos». */
function averageText(summary?: RatingSummary): string {
  if (!summary || summary.count === 0) return 'Todavía nadie la ha valorado';
  const avg = summary.average.toFixed(1).replace('.', ',');
  return `Media del hogar: ${avg} ★ · ${summary.count} ${summary.count === 1 ? 'voto' : 'votos'}`;
}

/** Cinco estrellas para valorar una receta. Pulsar la que ya tienes quita tu voto. */
export function StarRating({ summary, onRate, onClear, disabled }: StarRatingProps) {
  const theme = useTheme();
  const mine = summary?.mine ?? null;
  return (
    <View style={styles.box}>
      <Text style={[styles.label, { color: theme.text }]}>{mine ? 'Tu nota' : 'Tu nota: sin votar'}</Text>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((n) => {
          const selected = mine === n;
          return (
            <Pressable
              key={n}
              accessibilityRole="button"
              accessibilityLabel={`Valorar con ${n} ${n === 1 ? 'estrella' : 'estrellas'}`}
              accessibilityState={{ selected, disabled: !!disabled }}
              disabled={disabled}
              hitSlop={4}
              onPress={() => (selected ? onClear() : onRate(n))}
              style={({ pressed }) => [styles.star, (pressed || disabled) && styles.dim]}>
              <Ionicons name={mine !== null && n <= mine ? 'star' : 'star-outline'} size={fsm(36)} color={theme.accent} />
            </Pressable>
          );
        })}
      </View>
      <Text style={[styles.average, { color: theme.textSecondary }]}>{averageText(summary)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.xs },
  label: { fontSize: FontSize.body, fontWeight: FontWeight.semibold },
  stars: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  star: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.6 },
  average: { fontSize: FontSize.body },
});
