import { StyleSheet, Text, View } from 'react-native';

import { FontWeight } from '@/constants/theme';
import type { PersonBadge } from '@/lib/data';
import { fsm } from '@/lib/fontScale';
import { useTheme } from '@/hooks/use-theme';

import { initials } from './categories';

type AvatarsProps = { people: PersonBadge[] };

const MAX_SHOWN = 4;

/** Quién come: el icono de cada persona (o sus iniciales), en círculos separados (máximo 4 y un "+N"). */
export function Avatars({ people }: AvatarsProps) {
  const theme = useTheme();
  if (people.length === 0) return null;
  // Con 5 o más se enseñan 3 y el "+N", para no pasar de 4 círculos.
  const shown = people.length > MAX_SHOWN ? people.slice(0, MAX_SHOWN - 1) : people;
  const extra = people.length - shown.length;
  const size = fsm(24);
  const circle = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`Comen: ${people.map((p) => p.name).join(', ')}`}>
      {shown.map((p, i) => (
        <View
          key={`${p.name}-${i}`}
          style={[styles.circle, circle, { backgroundColor: theme.primarySoft }]}>
          {p.icon ? (
            <Text style={{ fontSize: size * 0.62, lineHeight: size * 0.9 }} allowFontScaling={false}>
              {p.icon}
            </Text>
          ) : (
            <Text
              style={[styles.initials, { color: theme.primary, fontSize: size * 0.42 }]}
              allowFontScaling={false}>
              {initials(p.name)}
            </Text>
          )}
        </View>
      ))}
      {extra > 0 ? (
        <View style={[styles.circle, circle, { backgroundColor: theme.surfaceMuted }]}>
          <Text
            style={[styles.initials, { color: theme.textSecondary, fontSize: size * 0.42 }]}
            allowFontScaling={false}>
            +{extra}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 3 },
  circle: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  initials: { fontWeight: FontWeight.bold },
});
