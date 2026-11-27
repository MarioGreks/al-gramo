import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FontSize, FontWeight, Radius, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type WeekHeaderProps = { label: string; onPrev: () => void; onNext: () => void };

/** Semana actual con flechas grandes para ir a la anterior o a la siguiente. */
export function WeekHeader({ label, onPrev, onNext }: WeekHeaderProps) {
  const theme = useTheme();
  const arrow = (name: 'chevron-back' | 'chevron-forward', text: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text}
      onPress={onPress}
      style={[styles.arrow, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Ionicons name={name} size={28} color={theme.primary} />
    </Pressable>
  );
  return (
    <View style={styles.row}>
      {arrow('chevron-back', 'Semana anterior', onPrev)}
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
      {arrow('chevron-forward', 'Semana siguiente', onNext)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  arrow: {
    width: TouchTarget,
    height: TouchTarget,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { flex: 1, fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold, textAlign: 'center' },
});
