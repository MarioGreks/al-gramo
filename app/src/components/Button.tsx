import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { FontSize, FontWeight, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'text';
  disabled?: boolean;
  loading?: boolean;
  /** Para TalkBack, si el título solo no se entiende (p. ej. «−»). */
  accessibilityLabel?: string;
};

/** Botón de ancho completo con cuatro variantes ("text" es un enlace discreto sin contorno). */
export function Button({ title, onPress, variant = 'primary', disabled, loading, accessibilityLabel }: ButtonProps) {
  const theme = useTheme();
  const palette = {
    primary: { bg: theme.primary, fg: theme.onPrimary, border: theme.primary },
    secondary: { bg: theme.surface, fg: theme.primary, border: theme.primary },
    danger: { bg: theme.surface, fg: theme.accent, border: theme.accent },
    text: { bg: 'transparent', fg: theme.textSecondary, border: 'transparent' },
  }[variant];
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!inactive }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: palette.bg, borderColor: palette.border },
        inactive && styles.inactive,
        variant === 'text' && styles.textButton,
        pressed && styles.pressed,
      ]}>
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <Text style={[styles.text, { color: palette.fg }, variant === 'text' && styles.textLink]}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: TouchTarget,
    borderRadius: Radius.md,
    borderWidth: 2,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold, textAlign: 'center' },
  textButton: { minHeight: 48 },
  textLink: { fontSize: FontSize.body, fontWeight: FontWeight.semibold, textDecorationLine: 'underline' },
  inactive: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
});
