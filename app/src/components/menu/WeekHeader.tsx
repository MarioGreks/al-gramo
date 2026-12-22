import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FontSize, FontWeight, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type WeekHeaderProps = {
  label: string;
  /** Lo que cambian las flechas, para el lector de pantalla. */
  unit?: 'Semana' | 'Mes';
  onPrev: () => void;
  onNext: () => void;
};

/** Semana actual en una línea ("23 – 29 nov") con flechas para ir a la anterior o a la siguiente. */
export function WeekHeader({ label, unit = 'Semana', onPrev, onNext }: WeekHeaderProps) {
  const theme = useTheme();
  const arrow = (name: 'chevron-back' | 'chevron-forward', text: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text}
      onPress={onPress}
      style={[styles.arrow, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Ionicons name={name} size={24} color={theme.primary} />
    </Pressable>
  );
  return (
    <View style={styles.row}>
      {arrow('chevron-back', `${unit} anterior`, onPrev)}
      <Text style={[styles.label, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {label}
      </Text>
      {arrow('chevron-forward', `${unit} siguiente`, onNext)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  arrow: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { flex: 1, fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold, textAlign: 'center' },
});
