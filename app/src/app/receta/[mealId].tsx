import { Ionicons } from '@expo/vector-icons';
import { Redirect, router, useFocusEffect, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { dialog } from '@/components/dialog/DialogProvider';
import { Chip } from '@/components/Chip';
import { Message } from '@/components/Message';
import { Screen } from '@/components/Screen';
import { usePucherito } from '@/components/pucherito/PucheritoProvider';
import { ChooseDishModal } from '@/components/menu/ChooseDishModal';
import { categoryStyle, softColor } from '@/components/menu/categories';
import { IngredientList } from '@/components/menu/IngredientList';
import { StepList } from '@/components/menu/StepList';
import { FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { fs } from '@/lib/fontScale';
import { useTheme } from '@/hooks/use-theme';
import {
  loadMenu,
  loadPersonBadges,
  loadRecipeDetails,
  markCooked,
  menuIdOfMeal,
  parseDateString,
  replaceMeal,
  setAttendance,
  weekStart,
  type MenuMealInfo,
  type PersonBadge,
  type RecipeDetail,
} from '@/lib/data';
import { loadPlanContext, type PlanContext } from '@/lib/menuPlan';
import { badgeLabel } from '@/lib/personIcons';
import { suggestAlternatives, type Recipe } from '@/lib/planner';
import { platoCocinado } from '@/lib/pucherito/frases';
import { buildIngredientLines } from '@/lib/recipeAmounts';
import { useSession } from '@/lib/session';

type Loaded = {
  meals: MenuMealInfo[];
  meal: MenuMealInfo;
  ctx: PlanContext;
  people: Map<string, PersonBadge>;
  details: Map<string, RecipeDetail>;
};

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/' as Href);
}

function RecipeContent({ householdId, mealId }: { householdId: string; mealId: string }) {
  const theme = useTheme();
  const { say } = usePucherito();
  const [data, setData] = useState<Loaded | null>(null);
  const [state, setState] = useState<'loading' | 'error' | 'missing' | 'ready'>('loading');
  const [attendees, setAttendees] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [options, setOptions] = useState<Recipe[] | null>(null);

  const load = useCallback(async (keepAttendees = false) => {
    try {
      const menuId = await menuIdOfMeal(mealId);
      const meals = menuId ? await loadMenu(menuId) : [];
      const meal = meals.find((m) => m.id === mealId);
      if (!meal) {
        setState('missing');
        return;
      }
      const [ctx, people, details] = await Promise.all([
        loadPlanContext(householdId, weekStart(parseDateString(meal.date))),
        loadPersonBadges(householdId),
        loadRecipeDetails(),
      ]);
      setData({ meals, meal, ctx, people, details });
      if (!keepAttendees) setAttendees(meal.attendeeIds);
      setState('ready');
    } catch (e) {
      console.warn('Error al cargar la receta', e);
      setState('error');
    }
  }, [householdId, mealId]);

  useEffect(() => {
    // Se aplaza un instante para no cambiar el estado de forma síncrona dentro del efecto.
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  // Al volver a la pantalla (p. ej. tras añadir algo a la nevera) se relee sin mostrar «cargando».
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void load(true);
    }, [load]),
  );

  if (state === 'error' || state === 'missing') {
    return (
      <Message
        icon="cloud-offline-outline"
        title={state === 'missing' ? 'No encontramos este plato' : 'No se pudo cargar la receta'}
        text={state === 'missing' ? 'Puede que se haya cambiado en el menú.' : 'Comprueba tu conexión.'}>
        {state === 'error' ? <Button title="Reintentar" onPress={() => void load()} /> : null}
        <Button title="Volver" variant="secondary" onPress={goBack} />
      </Message>
    );
  }
  if (!data) {
    return (
      <Screen style={styles.center}>
        <ActivityIndicator size="large" color={theme.primary} />
      </Screen>
    );
  }

  const { meal, ctx, people, details, meals } = data;
  const recipe = ctx.recipes.find((r) => r.id === meal.recipeId);
  if (!recipe) {
    return (
      <Message icon="alert-circle-outline" title="Receta no disponible" text="Esta receta ya no existe.">
        <Button title="Volver" onPress={goBack} />
      </Message>
    );
  }
  const detail = details.get(recipe.id);
  const cat = categoryStyle(recipe.category);
  const cooked = !!meal.cookedAt;
  const lines = buildIngredientLines(recipe, attendees, ctx.people, ctx.ingredients, ctx.pantry);

  async function toggle(personId: string) {
    const next = attendees.includes(personId) ? attendees.filter((id) => id !== personId) : [...attendees, personId];
    if (next.length === 0) {
      void dialog.notify({
        title: 'Falta alguien',
        message: 'Tiene que comer al menos una persona.',
        mood: 'thinking',
      });
      return;
    }
    const before = attendees;
    setAttendees(next);
    try {
      await setAttendance(mealId, next);
    } catch (e) {
      setAttendees(before);
      void dialog.notify({
        title: 'No se pudo guardar',
        message: e instanceof Error ? e.message : 'Inténtalo de nuevo.',
        mood: 'worried',
      });
    }
  }

  function openAlternatives() {
    const slots = meals.map((m) => ({ date: m.date, slot: m.slot, attendeeIds: m.attendeeIds }));
    const assignments = meals.map((m) => ({
      date: m.date,
      slot: m.slot,
      recipeId: m.recipeId,
      attendeeIds: m.attendeeIds,
    }));
    const index = meals.findIndex((m) => m.id === mealId);
    setOptions(suggestAlternatives(index, { ...ctx, slots, assignments, seed: `${householdId}:${mealId}` }, Infinity, true));
  }

  async function change(r: Recipe) {
    setOptions(null);
    setBusy(true);
    try {
      await replaceMeal(mealId, r.id);
      await load();
    } catch (e) {
      void dialog.notify({
        title: 'No se pudo cambiar',
        message: e instanceof Error ? e.message : 'Inténtalo de nuevo.',
        mood: 'worried',
      });
    }
    setBusy(false);
  }

  async function confirmCooked() {
    const ok = await dialog.confirm({
      title: '¿Ya lo habéis cocinado?',
      message: 'Restaremos los ingredientes de la nevera.',
      confirmText: 'Sí, ya está',
      cancelText: 'Todavía no',
    });
    if (!ok) return;
    setBusy(true);
    try {
      await markCooked(householdId, mealId, recipe!, attendees, ctx.people, ctx.pantry);
      goBack();
      say(platoCocinado, 'happy');
    } catch (e) {
      void dialog.notify({
        title: 'No se pudo guardar',
        message: e instanceof Error ? e.message : 'Inténtalo de nuevo.',
        mood: 'worried',
      });
    }
    setBusy(false);
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Button title="‹ Volver al menú" variant="secondary" onPress={goBack} />
        <View style={[styles.badge, { backgroundColor: softColor(cat.color) }]}>
          <Ionicons name={cat.icon} size={24} color={cat.color} />
          <Text style={[styles.badgeText, { color: cat.color }]}>
            {cat.label}
            {detail?.prepMinutes ? ` · ${detail.prepMinutes} min` : ''}
          </Text>
        </View>
        <Text style={[styles.title, { color: theme.text }]}>{recipe.title}</Text>
        {cooked ? (
          <View style={[styles.stamp, { backgroundColor: theme.primarySoft }]}>
            <Ionicons name="checkmark-circle" size={26} color={theme.primary} />
            <Text style={[styles.stampText, { color: theme.primary }]}>Cocinado</Text>
          </View>
        ) : null}
        {detail?.description ? (
          <Text style={[styles.body, { color: theme.textSecondary }]}>{detail.description}</Text>
        ) : null}

        <Text style={[styles.section, { color: theme.text }]}>¿Quién come?</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {ctx.people.map((p) => (
            <Chip
              compact
              key={p.id}
              label={badgeLabel(people.get(p.id))}
              selected={attendees.includes(p.id)}
              onPress={() => void toggle(p.id)}
            />
          ))}
        </ScrollView>

        <Text style={[styles.section, { color: theme.text }]}>Ingredientes</Text>
        <IngredientList
          lines={lines}
          onPressMissing={(id) => router.push(`/nevera?anadir=${id}&receta=${mealId}` as Href)}
        />
        {detail?.extraIngredients.map((t, i) => (
          <Text key={`${t}-${i}`} style={[styles.body, { color: theme.text }]}>
            {`•  ${t}`}
          </Text>
        ))}

        {detail && detail.steps.length > 0 ? (
          <>
            <Text style={[styles.section, { color: theme.text }]}>Pasos</Text>
            <StepList steps={detail.steps} />
          </>
        ) : null}

        {!cooked ? (
          <View style={styles.actions}>
            <Button title="Ya lo hemos cocinado" onPress={confirmCooked} loading={busy} />
            <Button title="Cambiar plato" variant="secondary" onPress={openAlternatives} disabled={busy} />
          </View>
        ) : null}
        {recipe.source === 'hogar' ? (
          <Button
            title="Editar receta"
            variant="secondary"
            onPress={() => router.push(`/receta-propia/${recipe.id}` as Href)}
          />
        ) : null}
      </ScrollView>
      <ChooseDishModal
        visible={options !== null}
        title="Cambiar plato"
        recipes={options ?? []}
        ingredients={ctx.ingredients}
        pantry={ctx.pantry}
        minutesById={new Map([...details].map(([id, d]) => [id, d.prepMinutes]))}
        onPick={(r) => void change(r)}
        onClose={() => setOptions(null)}
        footer={
          <Button
            title="Crear mi receta"
            variant="secondary"
            onPress={() => {
              setOptions(null);
              router.push('/receta-propia/nueva' as Href);
            }}
          />
        }
        onEdit={(r) => {
          setOptions(null);
          router.push(`/receta-propia/${r.id}` as Href);
        }}
      />
    </Screen>
  );
}

export default function RecetaScreen() {
  const { mealId } = useLocalSearchParams<{ mealId: string }>();
  const { household } = useSession();
  if (!household) return <Redirect href={'/bienvenida' as Href} />;
  return <RecipeContent householdId={household.id} mealId={mealId} />;
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { gap: Spacing.md, paddingBottom: Spacing.xxl },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  badgeText: { fontSize: FontSize.body, fontWeight: FontWeight.bold },
  title: { fontSize: FontSize.display, fontWeight: FontWeight.bold, lineHeight: fs(42) },
  stamp: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  stampText: { fontSize: FontSize.body, fontWeight: FontWeight.bold },
  body: { fontSize: FontSize.bodyLarge, lineHeight: fs(30) },
  section: { fontSize: FontSize.title - 4, fontWeight: FontWeight.bold, marginTop: Spacing.sm },
  chips: { flexDirection: 'row', gap: Spacing.sm, paddingRight: Spacing.md },
  actions: { gap: Spacing.md, marginTop: Spacing.lg },
});
