import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { PucheritoThinking } from '@/components/pucherito/PucheritoThinking';
import { Chip } from '@/components/Chip';
import { dialog } from '@/components/dialog/DialogProvider';
import { FormScreen } from '@/components/FormScreen';
import { TextField } from '@/components/TextField';
import { FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { fs } from '@/lib/fontScale';
import { useTheme } from '@/hooks/use-theme';
import { ALLERGENS, PORTIONS } from '@/lib/allergens';
import { PERSON_ICONS } from '@/lib/personIcons';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

type IngredientOption = { id: string; name: string };

/** Vuelve atrás o, si no hay pantalla previa, va a la pestaña Casa. */
function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/casa' as Href);
}

export default function PersonaEditor() {
  const theme = useTheme();
  const { id, primera } = useLocalSearchParams<{ id: string; primera?: string }>();
  const isNew = id === 'nueva';
  const { household } = useSession();

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string | null>(null);
  const [portion, setPortion] = useState(1.3);
  const [allergens, setAllergens] = useState<string[]>([]);
  const [disliked, setDisliked] = useState<IngredientOption[]>([]);
  const [query, setQuery] = useState('');
  const [foundOptions, setResults] = useState<IngredientOption[]>([]);
  const results = query.trim().length < 2 ? [] : foundOptions;

  // Carga la persona existente y los nombres de los ingredientes que no le gustan.
  useEffect(() => {
    if (isNew) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.from('people').select('*').eq('id', id).single();
      if (cancelled) return;
      if (error || !data) {
        void dialog.notify({
          title: 'No se pudo cargar a la persona',
          message: error?.message ?? 'No existe.',
          mood: 'worried',
        });
        goBack();
        return;
      }
      setName(data.name);
      setIcon(data.icon ?? null);
      setPortion(data.portion_factor);
      setAllergens(data.allergens);
      if (data.disliked_ingredient_ids.length > 0) {
        const { data: ings } = await supabase
          .from('ingredients')
          .select('id, name')
          .in('id', data.disliked_ingredient_ids);
        if (!cancelled && ings) setDisliked(ings);
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [id, isNew]);

  // Buscador de ingredientes (con una pequeña espera mientras se escribe).
  useEffect(() => {
    const term = query.trim().replace(/[%_\\,()]/g, ' ').trim();
    if (term.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { data } = await supabase
        .from('ingredients')
        .select('id, name')
        .ilike('name', `%${term}%`)
        .order('name')
        .limit(12);
      if (!cancelled && data) setResults(data);
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  function toggleAllergen(slug: string) {
    setAllergens((cur) => (cur.includes(slug) ? cur.filter((s) => s !== slug) : [...cur, slug]));
  }

  function addDisliked(option: IngredientOption) {
    setDisliked((cur) => (cur.some((d) => d.id === option.id) ? cur : [...cur, option]));
    setQuery('');
    setResults([]);
  }

  async function save() {
    const trimmed = name.trim();
    if (!trimmed) {
      void dialog.notify({ title: 'Falta el nombre', message: 'Escribe el nombre de la persona.', mood: 'thinking' });
      return;
    }
    if (!household) return;
    setSaving(true);
    const values = {
      name: trimmed,
      icon,
      portion_factor: portion,
      allergens,
      disliked_ingredient_ids: disliked.map((d) => d.id),
    };
    const { error } = isNew
      ? await supabase.from('people').insert({ ...values, household_id: household.id })
      : await supabase.from('people').update(values).eq('id', id);
    setSaving(false);
    if (error) {
      void dialog.notify({ title: 'No se pudo guardar', message: error.message, mood: 'worried' });
      return;
    }
    if (primera) router.replace('/casa' as Href);
    else goBack();
  }

  async function confirmDelete() {
    const ok = await dialog.confirm({
      title: '¿Borrar a esta persona?',
      message: `Se borrará a ${name.trim() || 'esta persona'} del hogar. No se puede deshacer.`,
      confirmText: 'Borrar',
      destructive: true,
    });
    if (!ok) return;
    setSaving(true);
    const { error } = await supabase.from('people').delete().eq('id', id);
    setSaving(false);
    if (error) void dialog.notify({ title: 'No se pudo borrar', message: error.message, mood: 'worried' });
    else goBack();
  }

  if (loading) {
    return (
      <FormScreen>
        <PucheritoThinking text="Un momento…" />
      </FormScreen>
    );
  }

  return (
    <FormScreen>
      <Text style={[styles.title, { color: theme.text }]}>
        {isNew ? (primera ? 'Añade a la primera persona' : 'Nueva persona') : 'Editar persona'}
      </Text>
      {primera ? (
        <Text style={[styles.hint, { color: theme.textSecondary }]}>
          Empieza por ti mismo. Después podrás añadir al resto de la familia desde la pestaña Casa.
        </Text>
      ) : null}

      <TextField label="Nombre" value={name} onChangeText={setName} placeholder="Nombre" maxLength={40} />

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Icono</Text>
        <Text style={[styles.hint, { color: theme.textSecondary }]}>
          Sale en el menú para ver de un vistazo quién come cada plato.
        </Text>
        <View style={styles.icons}>
          {PERSON_ICONS.map((emoji) => {
            const selected = icon === emoji;
            return (
              <Pressable
                key={emoji}
                accessibilityRole="button"
                accessibilityLabel={`Icono ${emoji}`}
                accessibilityState={{ selected }}
                onPress={() => setIcon(selected ? null : emoji)}
                style={[
                  styles.iconCell,
                  {
                    backgroundColor: selected ? theme.primarySoft : theme.surface,
                    borderColor: selected ? theme.primary : theme.border,
                  },
                ]}>
                <Text style={styles.iconText} allowFontScaling={false}>
                  {emoji}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {icon ? (
          <Button title="Quitar icono (usar iniciales)" variant="secondary" onPress={() => setIcon(null)} />
        ) : null}
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Ración</Text>
        <View style={styles.row}>
          {PORTIONS.map((p) => (
            <View key={p.value} style={styles.flex}>
              <Button
                title={p.label}
                variant={Math.abs(portion - p.value) < 0.01 ? 'primary' : 'secondary'}
                onPress={() => setPortion(p.value)}
              />
            </View>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Alergias e intolerancias</Text>
        <View style={styles.wrap}>
          {ALLERGENS.map((a) => (
            <Chip
              key={a.slug}
              label={a.label}
              selected={allergens.includes(a.slug)}
              onPress={() => toggleAllergen(a.slug)}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>No le gusta</Text>
        {disliked.length > 0 ? (
          <View style={styles.wrap}>
            {disliked.map((d) => (
              <Chip
                key={d.id}
                label={d.name}
                selected
                removable
                onPress={() => setDisliked((cur) => cur.filter((x) => x.id !== d.id))}
              />
            ))}
          </View>
        ) : null}
        <TextField
          value={query}
          onChangeText={setQuery}
          placeholder="Busca un ingrediente (por ejemplo, coliflor)"
          autoCorrect={false}
        />
        {results.length > 0 ? (
          <View style={styles.wrap}>
            {results
              .filter((r) => !disliked.some((d) => d.id === r.id))
              .map((r) => (
                <Chip key={r.id} label={r.name} onPress={() => addDisliked(r)} />
              ))}
          </View>
        ) : null}
      </View>

      <Button title="Guardar" onPress={save} loading={saving} />
      <Button title="Cancelar" variant="secondary" onPress={goBack} disabled={saving} />
      {!isNew ? <Button title="Borrar persona" variant="danger" onPress={confirmDelete} disabled={saving} /> : null}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: FontSize.display, fontWeight: FontWeight.bold },
  hint: { fontSize: FontSize.body, lineHeight: fs(26) },
  section: { gap: Spacing.sm },
  sectionTitle: { fontSize: FontSize.title - 4, fontWeight: FontWeight.bold },
  row: { flexDirection: 'row', gap: Spacing.sm },
  flex: { flex: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  iconCell: {
    width: 52,
    height: 52,
    borderWidth: 2,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: { fontSize: 28 },
});
