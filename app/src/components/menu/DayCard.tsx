import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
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
  /** Ingredientes principales que ya hay en casa; null = no se enseña. */
  pantry: { have: number; total: number } | null;
  cooked: boolean;
  people: PersonBadge[];
  /** Título de la guarnición, si la hay. */
  side: string | null;
  /** Receta alternativa (p. ej. para alérgicos) y quién la come. */
  alt: { title: string; people: PersonBadge[] } | null;
};

const SLOT_LABEL: Record<MealSlot, string> = { desayuno: 'Desayuno', comida: 'Comida', cena: 'Cena' };

type DayCardProps = {
  label: string;
  isToday: boolean;
  /** Ofrece añadir un desayuno si no lo hay (fin de semana). */
  canAddBreakfast: boolean;
  meals: Record<MealSlot, MealView | null>;
  /** Avisos por comida (tiempo relajado, sin receta...). */
  notices?: Partial<Record<MealSlot, string | null>>;
  onOpen: (mealId: string) => void;
  onChoose: (slot: MealSlot) => void;
};

/** Tarjeta de un día con su comida, su cena y, si lo hay, su desayuno. Hoy va destacado en verde. */
export function DayCard({ label, isToday, canAddBreakfast, meals, notices, onOpen, onChoose }: DayCardProps) {
  const theme = useTheme();
  const slots: MealSlot[] = meals.desayuno ? ['desayuno', 'comida', 'cena'] : ['comida', 'cena'];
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
      {canAddBreakfast && !meals.desayuno ? (
        <Button title="Añadir desayuno" variant="text" onPress={() => onChoose('desayuno')} />
      ) : null}
      {slots.map((slot, i) => {
        const meal = meals[slot];
        return (
          <View key={slot} style={i > 0 ? [styles.divider, { borderTopColor: theme.border }] : undefined}>
            <MealRow
              slotLabel={SLOT_LABEL[slot]}
              title={meal?.title ?? null}
              category={meal?.category ?? null}
              minutes={meal?.minutes ?? null}
              pantry={meal?.pantry ?? null}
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
