import { StyleSheet, Text } from 'react-native';

import { FontSize, FontWeight } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Título grande de cada pestaña. */
export function ScreenTitle({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: FontSize.title + 2, fontWeight: FontWeight.bold },
});
