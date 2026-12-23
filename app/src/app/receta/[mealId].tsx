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
import { RecipePhoto } from '@/components/menu/RecipePhoto';
import { StarRating } from '@/components/menu/StarRating';
import { StepList } from '@/components/menu/StepList';
import { FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { fs } from '@/lib/fontScale';
import { useTheme } from '@/hooks/use-theme';
import {
  loadMenu,
  loadPersonBadges,
  clearRating,
  loadRecipeDetails,
  markCooked,
  rateRecipe,
  setMealAlt,
  setMealSide,
  menuIdOfMeal,
  parseDateString,
  replaceMeal,
  removeMeal,
  setAttendance,
  toAssignment,
  weekStart,
  type MenuMealInfo,
  type PersonBadge,
  type RecipeDetail,
} from '@/lib/data';
import { loadPlanContext, type PlanContext } from '@/lib/menuPlan';
import { badgeLabel } from '@/lib/personIcons';
import {
  isLeftovers,
  mealConflicts,
  mealParts,
  sideFor,
  suggestAltRecipes,
  suggestAlternatives,
  suggestSides,
  type MenuAssignment,
  type Recipe,
} from '@/lib/planner';
import { platoCocinado } from '@/lib/pucherito/frases';
import { confirmAllergy } from '@/lib/confirmAllergy';
import { buildIngredientLines } from '@/lib/recipeAmounts';
import { useSession } from '@/lib/session';

type Tab = 'plato' | 'alt' | 'side';
type Picker = { kind: Tab; recipes: Recipe[] };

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
  const [picker, setPicker] = useState<Picker | null>(null);
  const [tab, setTab] = useState<Tab>('plato');

  const load = useCallback(
    async (keepAttendees = false) => {
      try {
        const menuId = await menuIdOfMeal(mealId);
        const meals = menuId ? await loadMenu(menuId) : [];
        const meal = meals.find((m) => m.id === mealId);
        if (!meal) {
          setState('missing');
          return;
        }
        const [ctx, people] = await Promise.all([
          loadPlanContext(householdId, weekStart(parseDateString(meal.date)), meals),
          loadPersonBadges(householdId),
          loadRecipeDetails(),
        ]);
        // Si el catálogo se ha recargado, los detalles también; si no, sale de la caché.
        const details = await loadRecipeDetails();
        setData({ meals, meal, ctx, people, details });
        if (!keepAttendees) setAttendees(meal.attendeeIds);
        setState('ready');
      } catch (e) {
        console.warn('Error al cargar la receta', e);
        setState('error');
      }
    },
    [householdId, mealId],
  );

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
        text={state === 'missing' ? 'Puede que se haya cambiado en el menú.' : 'Comprueba tu conexión.'}
      >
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
  const cooked = !!meal.cookedAt;
  // «Sobras» no se cocina ni se valora: solo se ve quién come y se puede cambiar.
  const leftovers = isLeftovers(recipe);
  const recipeById = new Map(ctx.recipes.map((r) => [r.id, r]));
  const altIds = meal.altAttendeeIds.filter((id) => attendees.includes(id));
  const parts = mealParts({ ...toAssignment(meal), attendeeIds: attendees, altAttendeeIds: altIds }, recipeById);
  const altRecipe = meal.altRecipeId ? recipeById.get(meal.altRecipeId) : undefined;
  const sideRecipe = meal.sideRecipeId ? recipeById.get(meal.sideRecipeId) : undefined;
  const hasAlt = !!altRecipe && altIds.length > 0;
  const hasSide = !!sideRecipe;
  // Si la pestaña elegida ya no existe (se quitó la alternativa o la guarnición), se vuelve a «Plato».
  const current: Tab = (tab === 'alt' && !hasAlt) || (tab === 'side' && !hasSide) ? 'plato' : tab;
  const shown = current === 'alt' ? altRecipe! : current === 'side' ? sideRecipe! : recipe;
  const shownIds = parts.find((p) => p.recipe.id === shown.id)?.attendeeIds ?? attendees;
  const shownDetail = details.get(shown.id);
  const shownCat = categoryStyle(shown.category);
  const lines = buildIngredientLines(shown, shownIds, ctx.people, ctx.ingredients, ctx.pantry);
  const altNames = altIds.map((id) => people.get(id)?.name ?? 'Persona');
  const altLabel = `Para ${altNames.join(', ')}`;
  const ingById = new Map(ctx.ingredients.map((i) => [i.id, i]));
  const conflictsOf = (a: MenuAssignment) => mealConflicts(a, recipeById, ctx.people, ingById);
  const nameOf = (id: string) => people.get(id)?.name ?? 'esa persona';
  const currentMeal = { ...toAssignment(meal), attendeeIds: attendees, altAttendeeIds: altIds };
  const conflicts = conflictsOf(currentMeal);

  async function toggle(personId: string) {
    if (busy) return;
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
    setBusy(true);
    let toAlt: string[] = [];
    if (!before.includes(personId)) {
      const altNext = meal.altAttendeeIds.filter((id) => next.includes(id));
      const added = { ...currentMeal, attendeeIds: next, altAttendeeIds: altNext };
      if (conflictsOf(added).includes(personId)) {
        const withAlt = { ...added, altAttendeeIds: [...altNext, personId] };
        if (altRecipe && !conflictsOf(withAlt).includes(personId)) {
          toAlt = [personId];
        } else if (!(await confirmAllergy([nameOf(personId)]))) {
          setBusy(false);
          return;
        }
      }
    }
    setAttendees(next);
    try {
      await setAttendance(mealId, next, toAlt);
      await load();
    } catch (e) {
      setAttendees(before);
      void dialog.notify({
        title: 'No se pudo guardar',
        message: e instanceof Error ? e.message : 'Inténtalo de nuevo.',
        mood: 'worried',
      });
    }
    setBusy(false);
  }

  function planInput() {
    const slots = meals.map((m) => ({
      date: m.date,
      slot: m.slot,
      attendeeIds: m.attendeeIds,
    }));
    const assignments = meals.map(toAssignment);
    const index = meals.findIndex((m) => m.id === mealId);
    return {
      index,
      input: { ...ctx, slots, assignments, seed: `${householdId}:${mealId}` },
    };
  }

  function openPicker(kind: Tab) {
    const { index, input } = planInput();
    const recipes =
      kind === 'plato'
        ? suggestAlternatives(index, input, Infinity, true)
        : kind === 'side'
          ? suggestSides(index, input, Infinity)
          : suggestAltRecipes(index, input, meal.altAttendeeIds, Infinity);
    setPicker({ kind, recipes });
  }

  /** Ejecuta un cambio, recarga sin pantalla de carga y avisa si falla. */
  async function apply(action: () => Promise<void>, errorTitle: string) {
    setBusy(true);
    try {
      await action();
      await load(true);
    } catch (e) {
      void dialog.notify({
        title: errorTitle,
        message: e instanceof Error ? e.message : 'Inténtalo de nuevo.',
        mood: 'worried',
      });
    }
    setBusy(false);
  }

  function pick(r: Recipe) {
    const kind = picker?.kind;
    setPicker(null);
    if (kind === 'plato') void change(r);
    else if (kind === 'side') void apply(() => setMealSide(mealId, r.id), 'No se pudo cambiar la guarnición');
    else void apply(() => setMealAlt(mealId, r.id, meal.altAttendeeIds), 'No se pudo cambiar la alternativa');
  }

  async function removeAlt() {
    const onlyMain = { ...currentMeal, altRecipeId: null, altAttendeeIds: [], sideRecipeId: null };
    const blocked = conflictsOf(onlyMain).filter((id) => altIds.includes(id));
    if (blocked.length > 0) {
      void dialog.notify({
        title: 'Mejor no quitarla',
        message: `El plato principal puede llevar algo que no le sienta bien a ${blocked
          .map(nameOf)
          .join(' y ')}. Dejo la alternativa para que coma sin problema.`,
        mood: 'worried',
      });
      return;
    }
    const ok = await dialog.confirm({
      title: '¿Quitar la alternativa?',
      message: `${altNames.join(' y ')} pasará${altNames.length > 1 ? 'n' : ''} a comer el plato principal.`,
      confirmText: 'Sí, quitar',
      cancelText: 'No',
    });
    if (ok) {
      setTab('plato');
      await apply(() => setMealAlt(mealId, null, []), 'No se pudo quitar la alternativa');
    }
  }

  async function removeSide() {
    setTab('plato');
    await apply(() => setMealSide(mealId, null), 'No se pudo quitar la guarnición');
  }

  async function removeBreakfast() {
    setBusy(true);
    try {
      await removeMeal(mealId);
      goBack();
    } catch (e) {
      void dialog.notify({
        title: 'No se pudo quitar el desayuno',
        message: e instanceof Error ? e.message : 'Inténtalo de nuevo.',
        mood: 'worried',
      });
    }
    setBusy(false);
  }

  async function rate(stars: number | null) {
    await apply(
      () => (stars === null ? clearRating(householdId, shown.id) : rateRecipe(householdId, shown.id, stars)),
      'No se pudo guardar tu voto',
    );
  }

  async function change(r: Recipe) {
    setBusy(true);
    try {
      const slots = meals.map((m) => ({
        date: m.date,
        slot: m.slot,
        attendeeIds: m.attendeeIds,
      }));
      const index = meals.findIndex((m) => m.id === mealId);
      // La guarnición se calcula con el plato nuevo ya en su hueco y sin alternativa.
      const assignments = meals.map((m, i) =>
        i === index
          ? {
              ...toAssignment(m),
              recipeId: r.id,
              altRecipeId: null,
              altAttendeeIds: [],
            }
          : toAssignment(m),
      );
      const side = sideFor(r, index, {
        ...ctx,
        slots,
        assignments,
        seed: `${householdId}:${mealId}`,
      });
      const changed = { ...currentMeal, recipeId: r.id, sideRecipeId: side, altRecipeId: null, altAttendeeIds: [] };
      const risk = conflictsOf(changed);
      if (risk.length > 0 && !(await confirmAllergy(risk.map(nameOf)))) {
        setBusy(false);
        return;
      }
      await replaceMeal(mealId, r, side);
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
      await markCooked({ ...meal, attendeeIds: attendees }, ctx.recipes, ctx.people, ctx.pantry, ctx);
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
        {hasAlt || hasSide ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <Chip compact label="Plato" selected={current === 'plato'} onPress={() => setTab('plato')} />
            {hasAlt ? (
              <Chip compact label={altLabel} selected={current === 'alt'} onPress={() => setTab('alt')} />
            ) : null}
            {hasSide ? (
              <Chip compact label="Guarnición" selected={current === 'side'} onPress={() => setTab('side')} />
            ) : null}
          </ScrollView>
        ) : null}
        <View style={[styles.badge, { backgroundColor: softColor(shownCat.color) }]}>
          <Ionicons name={shownCat.icon} size={24} color={shownCat.color} />
          <Text style={[styles.badgeText, { color: shownCat.color }]}>
            {shownCat.label}
            {shownDetail?.prepMinutes ? ` · ${shownDetail.prepMinutes} min` : ''}
          </Text>
        </View>
        <Text style={[styles.title, { color: theme.text }]}>{shown.title}</Text>
        {conflicts.length > 0 ? (
          <Text style={[styles.body, { color: theme.accent }]}>
            {`Ojo: esto puede no sentarle bien a ${conflicts.map(nameOf).join(' y ')}.`}
          </Text>
        ) : null}
        {cooked ? (
          <View style={[styles.stamp, { backgroundColor: theme.primarySoft }]}>
            <Ionicons name="checkmark-circle" size={26} color={theme.primary} />
            <Text style={[styles.stampText, { color: theme.primary }]}>Cocinado</Text>
          </View>
        ) : null}
        {shownDetail?.photo ? (
          <RecipePhoto key={shownDetail.photo.url} photo={shownDetail.photo} title={shown.title} />
        ) : null}
        {shownDetail?.description ? (
          <Text style={[styles.body, { color: theme.textSecondary }]}>{shownDetail.description}</Text>
        ) : null}

        {leftovers ? null : (
          <StarRating
            summary={ctx.ratingSummaries.get(shown.id)}
            disabled={busy}
            onRate={(n) => void rate(n)}
            onClear={() => void rate(null)}
          />
        )}

        {current === 'plato' ? (
          <>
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
          </>
        ) : null}

        {leftovers ? null : (
          <>
            <Text style={[styles.section, { color: theme.text }]}>Ingredientes</Text>
            <IngredientList
              lines={lines}
              onPressMissing={(id) => router.push(`/nevera?anadir=${id}&receta=${mealId}` as Href)}
            />
          </>
        )}
        {shownDetail?.extraIngredients.map((t, i) => (
          <Text key={`${t}-${i}`} style={[styles.body, { color: theme.text }]}>
            {`•  ${t}`}
          </Text>
        ))}

        {shownDetail && shownDetail.steps.length > 0 ? (
          <>
            <Text style={[styles.section, { color: theme.text }]}>Pasos</Text>
            <StepList steps={shownDetail.steps} />
          </>
        ) : null}

        {current === 'plato' && !cooked ? (
          <View style={styles.actions}>
            {leftovers ? null : <Button title="Ya lo hemos cocinado" onPress={confirmCooked} loading={busy} />}
            <Button title="Cambiar plato" variant="secondary" onPress={() => openPicker('plato')} disabled={busy} />
            {meal.slot === 'desayuno' ? (
              <Button
                title="Quitar desayuno"
                variant="secondary"
                onPress={() => void removeBreakfast()}
                disabled={busy}
              />
            ) : !hasSide && !leftovers ? (
              <Button
                title="Añadir guarnición"
                variant="secondary"
                onPress={() => openPicker('side')}
                disabled={busy}
              />
            ) : null}
          </View>
        ) : null}
        {current === 'side' && !cooked ? (
          <View style={styles.actions}>
            <Button title="Cambiar guarnición" variant="secondary" onPress={() => openPicker('side')} disabled={busy} />
            <Button title="Quitar guarnición" variant="secondary" onPress={() => void removeSide()} disabled={busy} />
          </View>
        ) : null}
        {current === 'alt' && !cooked ? (
          <View style={styles.actions}>
            <Button title="Cambiar alternativa" variant="secondary" onPress={() => openPicker('alt')} disabled={busy} />
            <Button title="Quitar alternativa" variant="secondary" onPress={() => void removeAlt()} disabled={busy} />
          </View>
        ) : null}
        {shown.source === 'hogar' ? (
          <Button
            title="Editar receta"
            variant="secondary"
            onPress={() => router.push(`/receta-propia/${shown.id}` as Href)}
          />
        ) : null}
      </ScrollView>
      <ChooseDishModal
        visible={picker !== null}
        title={
          picker?.kind === 'side'
            ? hasSide
              ? 'Cambiar guarnición'
              : 'Añadir guarnición'
            : picker?.kind === 'alt'
              ? 'Cambiar alternativa'
              : 'Cambiar plato'
        }
        recipes={picker?.recipes ?? []}
        ingredients={ctx.ingredients}
        pantry={ctx.pantry}
        minutesById={new Map([...details].map(([id, d]) => [id, d.prepMinutes]))}
        onPick={pick}
        onClose={() => setPicker(null)}
        footer={
          picker?.kind !== 'plato' ? undefined : (
            <Button
              title="Crear mi receta"
              variant="secondary"
              onPress={() => {
                setPicker(null);
                router.push('/receta-propia/nueva' as Href);
              }}
            />
          )
        }
        onEdit={(r) => {
          setPicker(null);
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
  title: {
    fontSize: FontSize.display,
    fontWeight: FontWeight.bold,
    lineHeight: fs(42),
  },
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
  section: {
    fontSize: FontSize.title - 4,
    fontWeight: FontWeight.bold,
    marginTop: Spacing.sm,
  },
  chips: { flexDirection: 'row', gap: Spacing.sm, paddingRight: Spacing.md },
  actions: { gap: Spacing.md, marginTop: Spacing.lg },
});
