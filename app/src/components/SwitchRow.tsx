import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Compact, FontSize, FontWeight, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fs } from '@/lib/fontScale';

type SwitchRowProps = { label: string; hint: string; value: boolean; onChange: (value: boolean) => void };

/** Interruptor con explicación. Se toca la fila entera; el Switch solo muestra el estado. */
export function SwitchRow({ label, hint, value, onChange }: SwitchRowProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.text}>
        <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
        <Text style={[styles.hint, { color: theme.textSecondary }]}>{hint}</Text>
      </View>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
        <Switch value={value} trackColor={{ true: theme.primary, false: theme.borderStrong }} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: TouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Compact.pad + 2,
    paddingVertical: Compact.rowV,
  },
  text: { flex: 1 },
  label: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.semibold },
  hint: { fontSize: FontSize.label, lineHeight: fs(22) },
});
