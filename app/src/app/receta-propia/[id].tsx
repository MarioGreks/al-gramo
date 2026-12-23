import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { dialog } from '@/components/dialog/DialogProvider';
import { FormScreen } from '@/components/FormScreen';
import { CATEGORY_OPTIONS, dayLabel } from '@/components/menu/categories';
import { IngredientPickerModal } from '@/components/menu/IngredientPickerModal';
import { TextField } from '@/components/TextField';
import { FontSize, FontWeight, Spacing } from '@/constants/theme';
import { ALLERGENS } from '@/lib/allergens';
import { fs } from '@/lib/fontScale';
import { useTheme } from '@/hooks/use-theme';
import {
  amountToText,
  deleteOwnRecipe,
  loadCatalog,
  loadOwnRecipe,
  loadPeople,
  mealsUsingRecipe,
  parseAmount,
  parseDateString,
  saveOwnRecipe,
  type OwnRecipeForm,
} from '@/lib/data';
import { proposeRecipe } from '@/lib/data/recipeProposal';
import type { Ingredient, MealSlot } from '@/lib/planner';
import { useSession } from '@/lib/session';

type Row = { ingredientId: string; text: string };

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/' as Href);
}

const unitName = (u: string) => (u === 'ud' ? 'unidades' : u === 'ml' ? 'ml' : 'g');

/** «martes», «martes y jueves», «lunes, martes y jueves». */
function joinDays(days: string[]): string {
  if (days.length <= 1) return days.join('');
  return `${days.slice(0, -1).join(', ')} y ${days[days.length - 1]}`;
}

export default function RecetaPropiaEditor() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'nueva';
  const { household } = useSession();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [catalog, setCatalog] = useState<Ingredient[]>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('verdura');
  const [minutes, setMinutes] = useState('');
  const [slots, setSlots] = useState<MealSlot[]>(['comida', 'cena']);
  const [servings, setServings] = useState(4);
  const [rows, setRows] = useState<Row[]>([]);
  const [extras, setExtras] = useState<string[]>([]);
  const [extraText, setExtraText] = useState('');
  const [steps, setSteps] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  const [wanted, setWanted] = useState('');
  const [proposing, setProposing] = useState(false);
  const [proposed, setProposed] = useState(false);
  const [proposalError, setProposalError] = useState<string | null>(null);
  const [avoided, setAvoided] = useState('');

  function applyForm(form: OwnRecipeForm) {
    setTitle(form.title);
    setCategory(form.category);
    setMinutes(form.prepMinutes ? String(form.prepMinutes) : '');
    setSlots(form.mealSlots);
    setServings(form.servings);
    setRows(form.ingredients.map((i) => ({ ingredientId: i.ingredientId, text: amountToText(i.amount) })));
    setExtras(form.extras);
    setSteps(form.steps);
  }

  // Solo para contar qué se evita; quien excluye los alérgenos es la función.
  useEffect(() => {
    if (!isNew || !household) return;
    void loadPeople(household.id)
      .then((people) => {
        const slugs = new Set(people.flatMap((p) => p.allergens));
        setAvoided(ALLERGENS.filter((a) => slugs.has(a.slug)).map((a) => a.label.toLowerCase()).join(', '));
      })
      .catch(() => {});
  }, [isNew, household]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [cat, form] = await Promise.all([loadCatalog(), isNew ? null : loadOwnRecipe(id)]);
        if (cancelled) return;
        setCatalog(cat.ingredients);
        if (form) applyForm(form);
        setLoading(false);
      } catch (e) {
        if (cancelled) return;
        void dialog.notify({
          title: 'No se pudo cargar la receta',
          message: e instanceof Error ? e.message : 'Comprueba tu conexión.',
          mood: 'worried',
        });
        goBack();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, isNew]);

  const byId = new Map(catalog.map((i) => [i.id, i]));

  function addIngredient(ingredient: Ingredient, amount: number) {
    setRows((cur) => [...cur, { ingredientId: ingredient.id, text: amountToText(amount) }]);
    setPicking(false);
  }

  function addExtra() {
    const t = extraText.trim();
    if (!t) return;
    setExtras((cur) => [...cur, t]);
    setExtraText('');
  }

  function toggleSlot(slot: MealSlot) {
    setSlots((cur) => (cur.includes(slot) ? cur.filter((s) => s !== slot) : [...cur, slot]));
  }

  async function propose() {
    if (!household) return;
    Keyboard.dismiss();
    const written = title.trim() || extraText.trim() || rows.length || extras.length || steps.length;
    if (written) {
      const ok = await dialog.confirm({
        title: '¿Cambiar la receta?',
        message: 'Se perderá lo que hay ahora en el formulario.',
        confirmText: 'Cambiar',
        mood: 'thinking',
      });
      if (!ok) return;
    }
    setProposing(true);
    setProposalError(null);
    try {
      const form = await proposeRecipe(household.id, wanted.trim(), servings);
      // Si otro móvil ha cambiado el catálogo, se recarga para poder mostrar los nombres.
      const fresh = await loadCatalog();
      setCatalog(fresh.ingredients);
      applyForm(form);
      setExtraText('');
      setProposed(true);
    } catch (e) {
      setProposalError(e instanceof Error ? e.message : 'Inténtalo de nuevo.');
    }
    setProposing(false);
  }

  async function save() {
    if (!household) return;
    const pending = extraText.trim();
    const form = {
      title,
      category,
      prepMinutes: parseAmount(minutes),
      mealSlots: slots,
      servings,
      ingredients: rows.map((r) => ({ ingredientId: r.ingredientId, amount: parseAmount(r.text) ?? 0 })),
      extras: pending ? [...extras, pending] : extras,
      steps,
    };
    setSaving(true);
    try {
      await saveOwnRecipe(household.id, form, isNew ? undefined : id);
    } catch (e) {
      setSaving(false);
      void dialog.notify({
        title: 'Revisa la receta',
        message: e instanceof Error ? e.message : 'Inténtalo de nuevo.',
        mood: 'thinking',
      });
      return;
    }
    setSaving(false);
    goBack();
  }

  async function confirmDelete() {
    setSaving(true);
    const dayName = (d: string) => dayLabel(parseDateString(d)).split(' ')[0].toLowerCase();
    let used: Awaited<ReturnType<typeof mealsUsingRecipe>>;
    try {
      used = await mealsUsingRecipe(id);
    } catch {
      // Sin saber si es la alternativa de alguien, no se borra.
      setSaving(false);
      void dialog.notify({ title: 'No se pudo borrar', message: 'Comprueba tu conexión.', mood: 'worried' });
      return;
    }
    setSaving(false);
    if (used.altDates.length > 0) {
      void dialog.notify({
        title: 'No se puede borrar todavía',
        message: `Es el plato alternativo del ${joinDays(used.altDates.map(dayName))}. Cámbialo antes de borrarla.`,
        mood: 'thinking',
      });
      return;
    }
    const days = used.dates.map(dayName);
    const ok = await dialog.confirm({
      title: '¿Borrar esta receta?',
      message:
        days.length > 0
          ? `Está en el menú del ${joinDays(days)}; se quitará de ahí.`
          : '¿Borrar esta receta? No se puede deshacer.',
      confirmText: 'Borrar',
      destructive: true,
    });
    if (!ok) return;
    setSaving(true);
    try {
      await deleteOwnRecipe(id);
    } catch (e) {
      setSaving(false);
      void dialog.notify({
        title: 'No se pudo borrar',
        message: e instanceof Error ? e.message : 'Inténtalo de nuevo.',
        mood: 'worried',
      });
      return;
    }
    setSaving(false);
    // Si se venía de la pantalla de la receta, ya no existe: se vuelve al menú.
    router.dismissAll();
  }

  if (loading) {
    return (
      <FormScreen>
        <ActivityIndicator size="large" color={theme.primary} />
      </FormScreen>
    );
  }

  const servingsPicker = (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: theme.text }]}>Para cuántas personas</Text>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Button
            title="−"
            accessibilityLabel="Una persona menos"
            variant="secondary"
            onPress={() => setServings((n) => Math.max(1, n - 1))}
          />
        </View>
        <Text style={[styles.count, { color: theme.text }]}>{servings}</Text>
        <View style={styles.flex}>
          <Button
            title="+"
            accessibilityLabel="Una persona más"
            variant="secondary"
            onPress={() => setServings((n) => Math.min(20, n + 1))}
          />
        </View>
      </View>
    </View>
  );

  return (
    <FormScreen>
      <Text style={[styles.title, { color: theme.text }]}>{isNew ? 'Crear mi receta' : 'Editar receta'}</Text>

      {isNew ? (
        <Card>
          <TextField
            label="¿Qué te apetece?"
            value={wanted}
            onChangeText={setWanted}
            placeholder="Por ejemplo, algo rápido con pollo y arroz"
            maxLength={200}
            multiline
            editable={!proposing}
          />
          {servingsPicker}
          {avoided ? <Text style={[styles.hint, { color: theme.text }]}>Se evitan: {avoided} (alergias de casa).</Text> : null}
          <Text style={[styles.hint, { color: theme.textSecondary }]}>
            Lo que escribas se envía a Google (Gemini). No pongas datos personales.
          </Text>
          <Button
            title={proposed ? 'Proponer otra' : 'Proponer receta'}
            variant="secondary"
            onPress={() => void propose()}
            loading={proposing}
            disabled={!wanted.trim() || saving}
          />
          <Text accessibilityLiveRegion="polite" style={[styles.hint, { color: proposalError ? theme.accent : theme.text }]}>
            {proposing
              ? 'Preparando la receta…'
              : (proposalError ??
                (proposed
                  ? 'Propuesta sin guardar. Revisa los ingredientes, las cantidades y las alergias, y pulsa Guardar.'
                  : 'O escríbela tú:'))}
          </Text>
        </Card>
      ) : null}

      {/* Mientras llega la propuesta no se puede editar: la respuesta pisaría los cambios. */}
      <View
        style={[styles.form, proposing && styles.blocked]}
        pointerEvents={proposing ? 'none' : 'auto'}
        importantForAccessibility={proposing ? 'no-hide-descendants' : 'auto'}>

        <TextField label="Nombre" value={title} onChangeText={setTitle} placeholder="Por ejemplo, lentejas de la abuela" maxLength={80} />

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Tipo de plato</Text>
          <View style={styles.wrap}>
            {CATEGORY_OPTIONS.map(([key, label]) => (
              <Chip key={key} label={label} selected={category === key} onPress={() => setCategory(key)} />
            ))}
          </View>
        </View>

        <TextField
          label="Minutos (opcional)"
          value={minutes}
          onChangeText={setMinutes}
          keyboardType="number-pad"
          maxLength={3}
          placeholder="Por ejemplo, 30"
        />

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>¿Para cuándo?</Text>
          <View style={styles.wrap}>
            <Chip label="Desayuno" selected={slots.includes('desayuno')} onPress={() => toggleSlot('desayuno')} />
            <Chip label="Comida" selected={slots.includes('comida')} onPress={() => toggleSlot('comida')} />
            <Chip label="Cena" selected={slots.includes('cena')} onPress={() => toggleSlot('cena')} />
          </View>
        </View>

        {isNew ? null : servingsPicker}

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Ingredientes</Text>
          <Text style={[styles.hint, { color: theme.textSecondary }]}>Las cantidades son para {servings} personas.</Text>
          {rows.map((r, i) => {
            const ing = byId.get(r.ingredientId);
            return (
              <View key={`${r.ingredientId}-${i}`} style={styles.section}>
                <TextField
                  label={`${ing?.name ?? 'Ingrediente'} (${unitName(ing?.unit ?? 'g')})`}
                  value={r.text}
                  keyboardType="decimal-pad"
                  maxLength={8}
                  onChangeText={(t) => setRows((cur) => cur.map((x, j) => (j === i ? { ...x, text: t } : x)))}
                />
                <Button
                  title={`Quitar ${ing?.name ?? 'ingrediente'}`}
                  variant="text"
                  onPress={() => setRows((cur) => cur.filter((_, j) => j !== i))}
                />
              </View>
            );
          })}
          {extras.map((t, i) => (
            <Chip key={`${t}-${i}`} label={t} selected removable onPress={() => setExtras((cur) => cur.filter((_, j) => j !== i))} />
          ))}
          <Button title="Añadir ingrediente" variant="secondary" onPress={() => setPicking(true)} />
          <TextField
            label="Escribir uno que no está"
            value={extraText}
            onChangeText={setExtraText}
            placeholder="Por ejemplo, 2 cucharadas de salsa de ostras"
            maxLength={80}
            onSubmitEditing={addExtra}
          />
          <Button title="Añadir lo que he escrito" variant="secondary" onPress={addExtra} disabled={!extraText.trim()} />
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Pasos</Text>
          {steps.map((s, i) => (
            <View key={i} style={styles.section}>
              <TextField
                label={`Paso ${i + 1}`}
                value={s}
                multiline
                onChangeText={(t) => setSteps((cur) => cur.map((x, j) => (j === i ? t : x)))}
              />
              <Button title={`Quitar paso ${i + 1}`} variant="text" onPress={() => setSteps((cur) => cur.filter((_, j) => j !== i))} />
            </View>
          ))}
          <Button title="Añadir paso" variant="secondary" onPress={() => setSteps((cur) => [...cur, ''])} />
        </View>

        <Button title="Guardar" onPress={save} loading={saving} />
      </View>
      <Button title="Cancelar" variant="secondary" onPress={goBack} disabled={saving} />
      {!isNew ? <Button title="Borrar receta" variant="danger" onPress={confirmDelete} disabled={saving} /> : null}

      <IngredientPickerModal
        visible={picking}
        ingredients={catalog}
        servings={servings}
        onAdd={addIngredient}
        onClose={() => setPicking(false)}
      />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: FontSize.display, fontWeight: FontWeight.bold },
  hint: { fontSize: FontSize.body, lineHeight: fs(26) },
  section: { gap: Spacing.sm },
  form: { gap: Spacing.lg },
  blocked: { opacity: 0.5 },
  sectionTitle: { fontSize: FontSize.title - 4, fontWeight: FontWeight.bold },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  count: { fontSize: FontSize.display, fontWeight: FontWeight.bold, minWidth: 56, textAlign: 'center' },
});
