import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { afterTransition } from '@/lib/afterTransition';

import { Button } from '@/components/Button';
import { dialog } from '@/components/dialog/DialogProvider';
import { Message } from '@/components/Message';
import { PucheritoEmpty } from '@/components/pucherito/PucheritoEmpty';
import { usePucherito } from '@/components/pucherito/PucheritoProvider';
import { PucheritoTalk } from '@/components/pucherito/PucheritoTalk';
import { PucheritoThinking } from '@/components/pucherito/PucheritoThinking';
import { Screen } from '@/components/Screen';
import { ScreenTitle } from '@/components/ScreenTitle';
import { ChooseDishModal } from '@/components/menu/ChooseDishModal';
import { dayLabel } from '@/components/menu/categories';
import { DayCard, type MealView } from '@/components/menu/DayCard';
import { PrefsChips } from '@/components/menu/PrefsChips';
import { PrefsSheet } from '@/components/menu/PrefsSheet';
import { WeekHeader } from '@/components/menu/WeekHeader';
import { Compact, FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  addDays,
  formatWeekRangeShort,
  parseDateString,
  toAssignment,
  toDateString,
  weekDays,
  weekStart,
} from '@/lib/data';
import { isWeekendDate, mealConflicts, type MealSlot, type MenuAssignment, type Recipe } from '@/lib/planner';
import { confirmAllergy } from '@/lib/confirmAllergy';
import { consejoDelDia, errorConexion, menuListo, presupuestoSuperado, vacioMenu, type PlatoMenu } from '@/lib/pucherito/frases';
import { syncMealReminders } from '@/lib/mealReminders';
import { useSession } from '@/lib/session';
import { useMenuFilters } from '@/lib/useMenuFilters';
import { prepFilters, useWeekMenu } from '@/lib/useWeekMenu';

type Target = { date: string; slot: MealSlot };

function MenuContent({ householdId }: { householdId: string }) {
  const theme = useTheme();
  const { say } = usePucherito();
  const [week, setWeek] = useState(() => weekStart());
  const filters = useMenuFilters(householdId, week);
  const prepLimits = useMemo(() => prepFilters(filters.effective), [filters.effective]);
  const { data, error, mealNotices, load, generate, suggest, fill } = useWeekMenu(householdId, week, prepLimits);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [target, setTarget] = useState<Target | null>(null);
  const [options, setOptions] = useState<Recipe[]>([]);

  // Recarga al volver a la pestaña (y al cambiar de semana).
  useFocusEffect(
    useCallback(() => afterTransition(() => void load()), [load]),
  );

  // Cada vez que cambia el menú (cargar, generar, rellenar un hueco) se reprograman los avisos de comidas.
  const meals = data?.meals;
  useEffect(() => {
    if (meals) void syncMealReminders(householdId);
  }, [meals, householdId]);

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
      void dialog.notify({
        title: 'No se pudo completar',
        message: e instanceof Error ? e.message : 'Inténtalo de nuevo.',
        mood: 'worried',
      });
    }
    setBusy(false);
  }

  async function generateAndCelebrate() {
    setGenerating(true);
    let outcome: Awaited<ReturnType<typeof generate>>;
    try {
      outcome = await generate(filters.effective);
    } finally {
      setGenerating(false);
    }
    if (!outcome) return;
    if (outcome.budget !== null && !outcome.withinBudget) {
      say(presupuestoSuperado(outcome.budget, outcome.total), 'worried');
    } else {
      say(menuListo(outcome.total), 'celebrate');
    }
  }

  async function confirmRegenerate() {
    const ok = await dialog.confirm({
      title: '¿Volver a generar el menú?',
      message: 'Cambiaremos los platos de esta semana. Lo que ya habéis cocinado y los desayunos se quedan como están.',
      confirmText: 'Volver a generar',
      mood: 'thinking',
    });
    if (ok) void run(generateAndCelebrate);
  }

  function openChooser(date: string, slot: MealSlot) {
    setOptions(suggest(date, slot));
    setTarget({ date, slot });
  }

  /** Nombres de quienes no deberían comer lo que les toca en esa comida. */
  function conflictNames(a: MenuAssignment, recipeById: Map<string, Recipe>): string[] {
    if (!data) return [];
    const ingById = new Map(data.ctx.ingredients.map((i) => [i.id, i]));
    return mealConflicts(a, recipeById, data.ctx.people, ingById).map((id) => data.people.get(id)?.name ?? 'Persona');
  }

  async function pick(recipe: Recipe) {
    if (!target) return;
    const t = target;
    setTarget(null);
    if (data) {
      const dish = { ...t, recipeId: recipe.id, attendeeIds: data.ctx.people.map((p) => p.id) };
      const risk = conflictNames(dish, new Map([[recipe.id, recipe]]));
      if (risk.length > 0 && !(await confirmAllergy(risk))) return;
    }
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
      people: m.attendeeIds.flatMap((id) => data.people.get(id) ?? []),
      side: (m.sideRecipeId && recipeById.get(m.sideRecipeId)?.title) || null,
      alt: (() => {
        const altRecipe = m.altRecipeId ? recipeById.get(m.altRecipeId) : undefined;
        const altPeople = m.altAttendeeIds.flatMap((id) => data.people.get(id) ?? []);
        return altRecipe && altPeople.length > 0 ? { title: altRecipe.title, people: altPeople } : null;
      })(),
    };
  };

  const noticeFor = (date: string, slot: MealSlot): string | null => {
    const m = data.meals.find((x) => x.date === date && x.slot === slot);
    const names = m && !m.cookedAt ? conflictNames(toAssignment(m), recipeById) : [];
    return names.length > 0 ? `No apto para ${names.join(' y ')}` : (mealNotices?.get(`${date}|${slot}`) ?? null);
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}>
        <View style={styles.header}>
          <ScreenTitle>Menú</ScreenTitle>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/receta-propia/nueva' as Href)}
            style={({ pressed }) => [
              styles.create,
              { backgroundColor: theme.primarySoft, borderColor: theme.primary },
              pressed && styles.pressed,
            ]}>
            <Ionicons name="add" size={22} color={theme.primary} />
            <Text style={[styles.createText, { color: theme.primary }]}>Crear mi receta</Text>
          </Pressable>
        </View>
        <WeekHeader
          label={formatWeekRangeShort(week)}
          onPrev={() => setWeek(addDays(week, -7))}
          onNext={() => setWeek(addDays(week, 7))}
        />
        {data.meals.length === 0 ? (
          <View style={styles.empty}>
            <PucheritoEmpty text={vacioMenu}>
              <PrefsChips prefs={filters.effective} onPress={() => setPrefsOpen(true)} />
              <Button title="Preparar el menú de la semana" onPress={() => void run(generateAndCelebrate)} loading={busy} />
            </PucheritoEmpty>
          </View>
        ) : (
          <>
            <PucheritoTalk text={consejo} size={92} layout="row" animate={false} compact />
            {weekDays(week).map((date) => (
              <DayCard
                key={date}
                label={dayLabel(parseDateString(date))}
                isToday={date === today}
                canAddBreakfast={isWeekendDate(date)}
                meals={{
                  desayuno: mealView(date, 'desayuno'),
                  comida: mealView(date, 'comida'),
                  cena: mealView(date, 'cena'),
                }}
                notices={{
                  desayuno: noticeFor(date, 'desayuno'),
                  comida: noticeFor(date, 'comida'),
                  cena: noticeFor(date, 'cena'),
                }}
                onOpen={(id) => router.push(`/receta/${id}` as Href)}
                onChoose={(slot) => openChooser(date, slot)}
              />
            ))}
            <PrefsChips prefs={filters.effective} onPress={() => setPrefsOpen(true)} />
            <Button title="Volver a generar el menú" variant="text" onPress={confirmRegenerate} loading={busy} />
          </>
        )}
      </ScrollView>
      <PrefsSheet
        visible={prefsOpen}
        prefs={filters.effective}
        onUseWeek={filters.applyForWeek}
        onSaveForever={filters.saveForever}
        onClose={() => setPrefsOpen(false)}
      />
      <ChooseDishModal
        visible={target !== null}
        title={target?.slot === 'desayuno' ? 'Elige un desayuno' : 'Elige un plato'}
        recipes={options}
        ingredients={data.ctx.ingredients}
        pantry={data.ctx.pantry}
        minutesById={minutesById}
        onPick={(r) => void pick(r)}
        onClose={() => setTarget(null)}
        onCreate={() => {
          setTarget(null);
          router.push('/receta-propia/nueva' as Href);
        }}
        onEdit={(r) => {
          setTarget(null);
          router.push(`/receta-propia/${r.id}` as Href);
        }}
      />
      <Modal visible={generating} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent>
        <View style={[styles.overlay, { backgroundColor: theme.background + 'F2' }]}>
          <PucheritoThinking text="Pensando el menú de la semana…" />
        </View>
      </Modal>
    </Screen>
  );
}

export default function MenuScreen() {
  const { household } = useSession();
  if (!household) return null;
  return <MenuContent householdId={household.id} />;
}

const styles = StyleSheet.create({
  content: { gap: Compact.gap + 2, paddingBottom: Spacing.xl },
  center: { alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  // Con letra muy grande el botón pasa a la línea de debajo del título.
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  create: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    borderWidth: 2,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md - 2,
  },
  createText: { fontSize: FontSize.body, fontWeight: FontWeight.bold },
  pressed: { opacity: 0.8 },
  loading: { fontSize: FontSize.bodyLarge },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.lg },
  empty: { gap: Spacing.lg, paddingVertical: Spacing.xl },
});
