import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Message } from '@/components/Message';
import { PucheritoEmpty } from '@/components/pucherito/PucheritoEmpty';
import { usePucherito } from '@/components/pucherito/PucheritoProvider';
import { PucheritoTalk } from '@/components/pucherito/PucheritoTalk';
import { Screen } from '@/components/Screen';
import { ScreenTitle } from '@/components/ScreenTitle';
import { ChooseDishModal } from '@/components/menu/ChooseDishModal';
import { dayLabel } from '@/components/menu/categories';
import { DayCard, type MealView } from '@/components/menu/DayCard';
import { WeekHeader } from '@/components/menu/WeekHeader';
import { FontSize, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { addDays, formatWeekRange, parseDateString, toDateString, weekDays, weekStart } from '@/lib/data';
import type { MealSlot, Recipe } from '@/lib/planner';
import { consejoDelDia, errorConexion, menuListo, vacioMenu, type PlatoMenu } from '@/lib/pucherito/frases';
import { useSession } from '@/lib/session';
import { useWeekMenu } from '@/lib/useWeekMenu';

type Target = { date: string; slot: MealSlot };

function MenuContent({ householdId }: { householdId: string }) {
  const theme = useTheme();
  const { say } = usePucherito();
  const [week, setWeek] = useState(() => weekStart());
  const { data, error, load, generate, suggest, fill } = useWeekMenu(householdId, week);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [target, setTarget] = useState<Target | null>(null);
  const [options, setOptions] = useState<Recipe[]>([]);

  // Recarga al volver a la pestaña (y al cambiar de semana).
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch (e) {
      Alert.alert('No se pudo completar', e instanceof Error ? e.message : 'Inténtalo de nuevo.');
    }
    setBusy(false);
  }

  async function generateAndCelebrate() {
    await generate();
    say(menuListo(), 'celebrate');
  }

  function confirmRegenerate() {
    Alert.alert(
      '¿Volver a generar el menú?',
      'Se cambiarán los platos de esta semana. Lo que ya habéis cocinado se queda como está.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Volver a generar', onPress: () => void run(generateAndCelebrate) },
      ],
    );
  }

  function openChooser(date: string, slot: MealSlot) {
    setOptions(suggest(date, slot));
    setTarget({ date, slot });
  }

  async function pick(recipe: Recipe) {
    if (!target) return;
    const t = target;
    setTarget(null);
    await run(() => fill(t.date, t.slot, recipe));
  }

  if (error && !data) {
    return (
      <Screen>
        <PucheritoEmpty text={errorConexion} mood="worried">
          <Button title="Reintentar" onPress={() => void load()} />
        </PucheritoEmpty>
      </Screen>
    );
  }

  if (!data) {
    return (
      <Screen style={styles.center}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={[styles.loading, { color: theme.textSecondary }]}>Cargando el menú...</Text>
      </Screen>
    );
  }

  if (data.ctx.people.length === 0) {
    return (
      <Message
        icon="people-outline"
        title="¿Quién come en casa?"
        text="Añade a las personas del hogar para poder preparar el menú con las raciones justas.">
        <Button title="Ir a Casa" onPress={() => router.navigate('/casa' as Href)} />
      </Message>
    );
  }

  const today = toDateString(new Date());
  const recipeById = new Map(data.ctx.recipes.map((r) => [r.id, r]));
  const minutesById = new Map([...data.details].map(([id, d]) => [id, d.prepMinutes]));
  // Consejo del día; si mañana hay legumbre seca, recuerda ponerla en remojo.
  const dryLegumes = new Set(
    data.ctx.ingredients.filter((i) => /^(lentejas|garbanzos|alubias)_(secas|secos)$/.test(i.slug)).map((i) => i.id),
  );
  const tomorrow = addDays(today, 1);
  const platosDeManana: PlatoMenu[] = data.meals
    .filter((m) => m.date === tomorrow)
    .flatMap((m) => {
      const r = recipeById.get(m.recipeId);
      return r ? [{ title: r.title, legumbreSeca: r.ingredients.some((ri) => dryLegumes.has(ri.ingredientId)) }] : [];
    });
  const consejo = consejoDelDia(new Date(), platosDeManana);
  const mealView = (date: string, slot: MealSlot): MealView | null => {
    const m = data.meals.find((x) => x.date === date && x.slot === slot);
    const recipe = m && recipeById.get(m.recipeId);
    if (!m || !recipe) return null;
    return {
      id: m.id,
      title: recipe.title,
      category: recipe.category,
      minutes: minutesById.get(recipe.id) ?? null,
      cooked: !!m.cookedAt,
      names: m.attendeeIds.flatMap((id) => data.names.get(id) ?? []),
    };
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}>
        <ScreenTitle>Menú</ScreenTitle>
        <WeekHeader
          label={formatWeekRange(week)}
          onPrev={() => setWeek(addDays(week, -7))}
          onNext={() => setWeek(addDays(week, 7))}
        />
        {data.meals.length === 0 ? (
          <View style={styles.empty}>
            <PucheritoEmpty text={vacioMenu}>
              <Button title="Preparar el menú de la semana" onPress={() => void run(generateAndCelebrate)} loading={busy} />
            </PucheritoEmpty>
          </View>
        ) : (
          <>
            <PucheritoTalk text={consejo} size={92} layout="row" animate={false} compact />
            <Button title="Volver a generar" variant="secondary" onPress={confirmRegenerate} loading={busy} />
            {weekDays(week).map((date) => (
              <DayCard
                key={date}
                label={dayLabel(parseDateString(date))}
                isToday={date === today}
                meals={{ comida: mealView(date, 'comida'), cena: mealView(date, 'cena') }}
                onOpen={(id) => router.push(`/receta/${id}` as Href)}
                onChoose={(slot) => openChooser(date, slot)}
              />
            ))}
          </>
        )}
      </ScrollView>
      <ChooseDishModal
        visible={target !== null}
        title="Elige un plato"
        recipes={options}
        minutesById={minutesById}
        onPick={(r) => void pick(r)}
        onClose={() => setTarget(null)}
      />
    </Screen>
  );
}

export default function MenuScreen() {
  const { household } = useSession();
  if (!household) return null;
  return <MenuContent householdId={household.id} />;
}

const styles = StyleSheet.create({
  content: { gap: Spacing.md, paddingBottom: Spacing.xl },
  center: { alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  loading: { fontSize: FontSize.bodyLarge },
  empty: { gap: Spacing.lg, paddingVertical: Spacing.xl },
});
