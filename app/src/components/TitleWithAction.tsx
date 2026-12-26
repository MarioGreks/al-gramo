import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ScreenTitle } from '@/components/ScreenTitle';
import { FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  title: string;
  action: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
};

/** Título de una pestaña con su acción principal al lado. */
export function TitleWithAction({ title, action, icon, onPress }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.header}>
      <ScreenTitle>{title}</ScreenTitle>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [
          styles.action,
          { backgroundColor: theme.primarySoft, borderColor: theme.primary },
          pressed && styles.pressed,
        ]}>
        <Ionicons name={icon} size={22} color={theme.primary} />
        <Text style={[styles.actionText, { color: theme.primary }]}>{action}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  // Con letra muy grande el botón pasa a la línea de debajo del título.
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  action: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    borderWidth: 2,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md - 2,
  },
  actionText: { fontSize: FontSize.body, fontWeight: FontWeight.bold },
  pressed: { opacity: 0.8 },
});
