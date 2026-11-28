import { StyleSheet, Text, View } from 'react-native';

import { FontWeight } from '@/constants/theme';
import { fs } from '@/lib/fontScale';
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
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    marginRight: -4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { fontSize: fs(12), fontWeight: FontWeight.bold },
});
