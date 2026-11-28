import { StyleSheet, Text, View } from 'react-native';

import { FontSize, FontWeight, Spacing } from '@/constants/theme';
import { fs } from '@/lib/fontScale';
import { useTheme } from '@/hooks/use-theme';

/** Pasos numerados con letra grande. */
export function StepList({ steps }: { steps: string[] }) {
  const theme = useTheme();
  return (
    <View style={styles.list}>
      {steps.map((step, i) => (
        <View key={i} style={styles.row}>
          <View style={[styles.number, { backgroundColor: theme.primary }]}>
            <Text style={[styles.numberText, { color: theme.onPrimary }]}>{i + 1}</Text>
          </View>
          <Text style={[styles.text, { color: theme.text }]}>{step}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.md },
  row: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  number: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  numberText: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold },
  text: { flex: 1, fontSize: FontSize.bodyLarge, lineHeight: fs(30) },
});
