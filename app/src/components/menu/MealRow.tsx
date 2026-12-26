import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { fs, fsm } from '@/lib/fontScale';
import { useTheme } from '@/hooks/use-theme';

import type { PersonBadge } from '@/lib/data';

import { Avatars } from './Avatars';
import { categoryStyle, softColor } from './categories';

type MealRowProps = {
  slotLabel: string;
  title: string | null;
  category: string | null;
  minutes: number | null;
  pantry?: { have: number; total: number } | null;
  cooked: boolean;
  people: PersonBadge[];
  side?: string | null;
  alt?: { title: string; people: PersonBadge[] } | null;
  /** Aviso de la última generación (p. ej. no había recetas tan rápidas). */
  notice?: string | null;
  onOpen: () => void;
  onChoose: () => void;
};

function joinNames(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

/** Un desayuno, comida o cena dentro de la tarjeta del día. */
export function MealRow({
  slotLabel,
  title,
  category,
  minutes,
  pantry,
  cooked,
  people,
  side,
  alt,
  notice,
  onOpen,
  onChoose,
}: MealRowProps) {
  const theme = useTheme();
  const cat = categoryStyle(category);

  if (!title) {
    return (
      <View style={styles.row}>
        <View style={[styles.icon, { backgroundColor: theme.surfaceMuted }]}>
          <Ionicons name="help" size={26} color={theme.textSecondary} />
        </View>
        <View style={styles.body}>
          <Text style={[styles.slot, { color: theme.textSecondary }]}>{slotLabel}</Text>
          <Text style={[styles.empty, { color: theme.textSecondary }]}>Sin plato</Text>
          {notice ? <Text style={[styles.notice, { color: theme.accent }]}>{notice}</Text> : null}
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
      accessibilityLabel={`${slotLabel}: ${title}${pantry?.have ? `. Tienes ${pantry.have} de ${pantry.total} ingredientes` : ''}`}
      onPress={onOpen}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={[styles.icon, { backgroundColor: softColor(cat.color) }]}>
        <Ionicons name={cat.icon} size={fsm(26)} color={cat.color} />
      </View>
      <View style={styles.body}>
        <View style={styles.meta}>
          <Text style={[styles.slot, { color: theme.textSecondary }]}>
            {slotLabel}
            {minutes ? ` · ${minutes} min` : ''}
          </Text>
          <Avatars people={people} />
          {cooked ? (
            <View style={[styles.stamp, { backgroundColor: theme.primarySoft }]}>
              <Ionicons name="checkmark-circle" size={16} color={theme.primary} />
              <Text style={[styles.stampText, { color: theme.primary }]}>Cocinado</Text>
            </View>
          ) : null}
        </View>
        <Text style={[styles.title, { color: theme.text }]} numberOfLines={2}>
          {title}
        </Text>
        {pantry && pantry.have > 0 ? (
          <Text style={[styles.extra, { color: theme.primary }]}>{`Tienes ${pantry.have} de ${pantry.total}`}</Text>
        ) : null}
        {side ? (
          <Text style={[styles.extra, { color: theme.textSecondary }]} numberOfLines={2}>
            {`+ ${side}`}
          </Text>
        ) : null}
        {alt ? (
          <Text style={[styles.extra, { color: theme.textSecondary }]} numberOfLines={2}>
            {`Para ${joinNames(alt.people.map((p) => p.name))}: ${alt.title}`}
          </Text>
        ) : null}
        {notice ? <Text style={[styles.notice, { color: theme.accent }]}>{notice}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={24} color={theme.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: Spacing.md - 4 },
  pressed: { opacity: 0.7 },
  icon: { width: fsm(54), height: fsm(54), borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 0 },
  slot: { fontSize: FontSize.label, fontWeight: FontWeight.semibold },
  title: { fontSize: FontSize.body + 1, fontWeight: FontWeight.bold, lineHeight: fs(24) },
  notice: { fontSize: FontSize.label, fontWeight: FontWeight.semibold },
  extra: { fontSize: FontSize.label, lineHeight: fs(20) },
  empty: { fontSize: FontSize.bodyLarge, fontStyle: 'italic' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flexWrap: 'wrap' },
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
    minHeight: 48,
    justifyContent: 'center',
    borderWidth: 2,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
  },
  chooseText: { fontSize: FontSize.body, fontWeight: FontWeight.bold },
});
