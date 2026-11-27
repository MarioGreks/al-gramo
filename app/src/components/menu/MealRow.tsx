import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FontSize, FontWeight, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Avatars } from './Avatars';
import { categoryStyle, softColor } from './categories';

type MealRowProps = {
  slotLabel: string;
  title: string | null;
  category: string | null;
  minutes: number | null;
  cooked: boolean;
  names: string[];
  onOpen: () => void;
  onChoose: () => void;
};

/** Una comida o cena dentro de la tarjeta del día. */
export function MealRow({ slotLabel, title, category, minutes, cooked, names, onOpen, onChoose }: MealRowProps) {
  const theme = useTheme();
  const cat = categoryStyle(category);

  if (!title) {
    return (
      <View style={styles.row}>
        <View style={[styles.icon, { backgroundColor: theme.surfaceMuted }]}>
          <Ionicons name="help" size={30} color={theme.textSecondary} />
        </View>
        <View style={styles.body}>
          <Text style={[styles.slot, { color: theme.textSecondary }]}>{slotLabel}</Text>
          <Text style={[styles.empty, { color: theme.textSecondary }]}>Sin plato</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Elegir plato para ${slotLabel.toLowerCase()}`}
          onPress={onChoose}
          style={[styles.choose, { borderColor: theme.primary }]}>
          <Text style={[styles.chooseText, { color: theme.primary }]}>Elegir</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${slotLabel}: ${title}`}
      onPress={onOpen}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={[styles.icon, { backgroundColor: softColor(cat.color) }]}>
        <Ionicons name={cat.icon} size={30} color={cat.color} />
      </View>
      <View style={styles.body}>
        <Text style={[styles.slot, { color: theme.textSecondary }]}>
          {slotLabel}
          {minutes ? ` · ${minutes} min` : ''}
        </Text>
        <Text style={[styles.title, { color: theme.text }]} numberOfLines={2}>
          {title}
        </Text>
        <View style={styles.meta}>
          <Avatars names={names} />
          {cooked ? (
            <View style={[styles.stamp, { backgroundColor: theme.primarySoft }]}>
              <Ionicons name="checkmark-circle" size={18} color={theme.primary} />
              <Text style={[styles.stampText, { color: theme.primary }]}>Cocinado</Text>
            </View>
          ) : null}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={26} color={theme.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: TouchTarget + 24, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  pressed: { opacity: 0.7 },
  icon: { width: 60, height: 60, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 2 },
  slot: { fontSize: FontSize.label, fontWeight: FontWeight.semibold },
  title: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold, lineHeight: 26 },
  empty: { fontSize: FontSize.bodyLarge, fontStyle: 'italic' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginTop: 4 },
  stamp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  stampText: { fontSize: FontSize.label - 1, fontWeight: FontWeight.bold },
  choose: {
    minHeight: TouchTarget - 8,
    justifyContent: 'center',
    borderWidth: 2,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
  },
  chooseText: { fontSize: FontSize.body, fontWeight: FontWeight.bold },
});
