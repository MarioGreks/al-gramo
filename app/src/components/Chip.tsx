import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';

import { FontSize, FontWeight, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  /** Muestra una cruz para indicar que se puede quitar. */
  removable?: boolean;
  /** Versión más baja para filas con scroll horizontal. */
  compact?: boolean;
};

/** Etiqueta seleccionable (alérgenos, ingredientes que no gustan...). */
export function Chip({ label, selected, onPress, removable, compact }: ChipProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={removable ? `Quitar ${label}` : label}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[
        styles.chip,
        compact && styles.compact,
        {
          backgroundColor: selected ? theme.primary : theme.surface,
          borderColor: selected ? theme.primary : theme.borderStrong,
        },
      ]}>
      <Text style={[styles.text, { color: selected ? theme.onPrimary : theme.text }]}>{label}</Text>
      {removable ? (
        <Ionicons name="close" size={22} color={selected ? theme.onPrimary : theme.text} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: TouchTarget - 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    borderWidth: 2,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  compact: { minHeight: 48, paddingHorizontal: Spacing.md - 2, paddingVertical: 0 },
  text: { fontSize: FontSize.body, fontWeight: FontWeight.semibold },
});
