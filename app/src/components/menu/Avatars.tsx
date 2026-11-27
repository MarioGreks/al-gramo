import { StyleSheet, Text, View } from 'react-native';

import { FontSize, FontWeight } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { initials } from './categories';

type AvatarsProps = { names: string[] };

/** Iniciales de quien come, en círculos (máximo 4 y un "+N"). */
export function Avatars({ names }: AvatarsProps) {
  const theme = useTheme();
  const shown = names.slice(0, 4);
  const extra = names.length - shown.length;
  return (
    <View style={styles.row} accessibilityLabel={`Comen: ${names.join(', ')}`}>
      {shown.map((name, i) => (
        <View
          key={`${name}-${i}`}
          style={[styles.circle, { backgroundColor: theme.primarySoft, borderColor: theme.surface }]}>
          <Text style={[styles.text, { color: theme.primary }]}>{initials(name)}</Text>
        </View>
      ))}
      {extra > 0 ? (
        <View style={[styles.circle, { backgroundColor: theme.surfaceMuted, borderColor: theme.surface }]}>
          <Text style={[styles.text, { color: theme.textSecondary }]}>+{extra}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  circle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    marginRight: -6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { fontSize: FontSize.label - 3, fontWeight: FontWeight.bold },
});
