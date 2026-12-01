import { StyleSheet, Text, View } from 'react-native';

import { FontSize, FontWeight, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Pucherito } from './Pucherito';

type Props = {
  /** Lo que se muestra debajo (fijo: sin bocadillo ni pitido). */
  text: string;
  size?: number;
};

/** Sustituye a la rueda de carga: Pucherito pensando con un texto fijo debajo. */
export function PucheritoThinking({ text, size = 140 }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.container} accessible accessibilityRole="progressbar" accessibilityLabel={text}>
      <Pucherito size={size} mood="thinking" />
      <Text style={[styles.text, { color: theme.textSecondary }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  text: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.semibold, textAlign: 'center' },
});
