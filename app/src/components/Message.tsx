import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { fs } from '@/lib/fontScale';
import { useTheme } from '@/hooks/use-theme';

type MessageProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  text: string;
  children?: ReactNode;
};

/** Pantalla completa con icono, título, explicación y, opcionalmente, un botón. */
export function Message({ icon, title, text, children }: MessageProps) {
  const theme = useTheme();
  return (
    <Screen style={styles.center}>
      <View style={[styles.circle, { backgroundColor: theme.accentSoft }]}>
        <Ionicons name={icon} size={56} color={theme.accent} />
      </View>
      <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.text, { color: theme.textSecondary }]}>{text}</Text>
      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  circle: {
    width: 112,
    height: 112,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: FontSize.title, fontWeight: FontWeight.bold, textAlign: 'center' },
  text: { fontSize: FontSize.body, lineHeight: fs(26), textAlign: 'center', maxWidth: 380 },
});
