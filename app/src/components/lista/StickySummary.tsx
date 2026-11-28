import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatPrice, type ShoppingSummary } from '@/lib/data';

/** Alto de la barra fija (≈ 48 px). */
export const STICKY_HEIGHT = 48;
const SLIDE = 12;

type Props = {
  summary: ShoppingSummary;
  done: number;
  /** Desplazamiento actual de la lista (hilo de UI). */
  scrollY: SharedValue<number>;
  /** Desplazamiento a partir del cual la tarjeta de resumen ya no se ve. */
  threshold: SharedValue<number>;
};

/** Barra compacta fija arriba: aparece al salir de la vista la tarjeta de resumen. */
export function StickySummary({ summary, done, scrollY, threshold }: Props) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const shown = useSharedValue(0);
  const { count, checkedTotal, pendingTotal } = summary;
  const progress = count > 0 ? Math.min(1, done / count) : 0;

  useAnimatedReaction(
    () => threshold.value > 0 && scrollY.value > threshold.value,
    (visible, previous) => {
      if (visible === previous) return;
      shown.value = reduceMotion ? (visible ? 1 : 0) : withTiming(visible ? 1 : 0, { duration: 180 });
    },
    [reduceMotion],
  );

  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: reduceMotion ? 0 : (shown.value - 1) * SLIDE }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.bar, { backgroundColor: theme.surface }, style]}>
      <View style={styles.amounts}>
        <Text style={[styles.text, { color: theme.primary }]}>En el carro {formatPrice(checkedTotal)}</Text>
        <Text style={[styles.text, { color: theme.text }]}>Falta {formatPrice(pendingTotal)}</Text>
      </View>
      <View style={[styles.track, { backgroundColor: theme.surfaceMuted }]}>
        <View style={[styles.fill, { backgroundColor: theme.primary, width: `${Math.round(progress * 100)}%` }]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: STICKY_HEIGHT,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
    gap: 6,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  amounts: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.sm },
  text: { fontSize: FontSize.body, fontWeight: FontWeight.bold },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2 },
});
