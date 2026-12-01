import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { Compact, FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { PersonBadge } from '@/lib/data';
import type { MealSlot } from '@/lib/planner';

import { MealRow } from './MealRow';

export type MealView = {
  id: string;
  title: string;
  category: string | null;
  minutes: number | null;
  cooked: boolean;
  people: PersonBadge[];
  /** Título de la guarnición, si la hay. */
  side: string | null;
  /** Receta alternativa (p. ej. para alérgicos) y quién la come. */
  alt: { title: string; people: PersonBadge[] } | null;
};

type DayCardProps = {
  label: string;
  isToday: boolean;
  meals: Record<MealSlot, MealView | null>;
  /** Avisos por comida (tiempo relajado, sin receta...). */
  notices?: Partial<Record<MealSlot, string | null>>;
  onOpen: (mealId: string) => void;
  onChoose: (slot: MealSlot) => void;
};

/** Tarjeta de un día con su comida y su cena. Hoy va destacado en verde. */
export function DayCard({ label, isToday, meals, notices, onOpen, onChoose }: DayCardProps) {
  const theme = useTheme();
  return (
    <Card style={isToday ? { borderColor: theme.primary, borderWidth: 2 } : undefined}>
      <View style={styles.header}>
        <Text style={[styles.day, { color: isToday ? theme.primary : theme.text }]}>{label}</Text>
        {isToday ? (
          <View style={[styles.today, { backgroundColor: theme.primary }]}>
            <Text style={[styles.todayText, { color: theme.onPrimary }]}>Hoy</Text>
          </View>
        ) : null}
      </View>
      {(['comida', 'cena'] as const).map((slot, i) => {
        const meal = meals[slot];
        return (
          <View key={slot} style={i === 1 ? [styles.divider, { borderTopColor: theme.border }] : undefined}>
            <MealRow
              slotLabel={slot === 'comida' ? 'Comida' : 'Cena'}
              title={meal?.title ?? null}
              category={meal?.category ?? null}
              minutes={meal?.minutes ?? null}
              cooked={meal?.cooked ?? false}
              people={meal?.people ?? []}
              side={meal?.side ?? null}
              alt={meal?.alt ?? null}
              notice={notices?.[slot] ?? null}
              onOpen={() => meal && onOpen(meal.id)}
              onChoose={() => onChoose(slot)}
            />
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  day: { fontSize: FontSize.bodyLarge + 1, fontWeight: FontWeight.bold },
  today: { borderRadius: Radius.pill, paddingHorizontal: Spacing.sm + 2, paddingVertical: 1 },
  todayText: { fontSize: FontSize.label, fontWeight: FontWeight.bold },
  divider: { borderTopWidth: 1, paddingTop: Compact.gap },
});
