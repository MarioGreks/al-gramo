import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import { Backdrop, FontSize, FontWeight, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { fs } from '@/lib/fontScale';
import { useTheme } from '@/hooks/use-theme';
import { isLeftovers, pantryCoverage, type Ingredient, type PantryItem, type Recipe } from '@/lib/planner';

import { categoryStyle, softColor } from './categories';

type ChooseDishModalProps = {
  visible: boolean;
  title: string;
  /** Todas las recetas válidas para el hueco, mejor puntuadas primero. */
  recipes: Recipe[];
  ingredients: Ingredient[];
  pantry: PantryItem[];
  minutesById: Map<string, number | null>;
  onPick: (recipe: Recipe) => void;
  onClose: () => void;
  /** Si se pasa, muestra «Crear mi receta» encima de la lista, también al buscar. */
  onCreate?: () => void;
  /** Si se pasa, las recetas propias del hogar muestran un lápiz para editarlas. */
  onEdit?: (recipe: Recipe) => void;
};

const TOP = 5;
const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Selector de plato: uno al azar, lo que más aprovecha la nevera, y buscador con la lista completa. */
export function ChooseDishModal({
  visible,
  title,
  recipes,
  ingredients,
  pantry,
  minutesById,
  onPick,
  onClose,
  onCreate,
  onEdit,
}: ChooseDishModalProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');

  const leftovers = recipes.find(isLeftovers);
  const dishes = useMemo(() => recipes.filter((r) => !isLeftovers(r)), [recipes]);
  const rows = useMemo(
    () => dishes.map((recipe, order) => ({ recipe, order, ...pantryCoverage(recipe, ingredients, pantry) })),
    [dishes, ingredients, pantry],
  );
  const top = useMemo(
    () =>
      rows
        .filter((r) => r.have > 0)
        .sort((a, b) => b.have / b.total - a.have / a.total || b.have - a.have || a.order - b.order)
        .slice(0, TOP),
    [rows],
  );
  const q = norm(query.trim());
  const all = useMemo(
    () =>
      rows
        .filter((r) => !q || norm(r.recipe.title).includes(q))
        .sort(
          (a, b) =>
            Number(b.recipe.source === 'hogar') - Number(a.recipe.source === 'hogar') ||
            a.recipe.title.localeCompare(b.recipe.title, 'es'),
        ),
    [rows, q],
  );

  function close() {
    setQuery('');
    onClose();
  }

  function renderRow(r: (typeof rows)[number], key: string) {
    const cat = categoryStyle(r.recipe.category);
    const minutes = minutesById.get(r.recipe.id);
    const editable = onEdit && r.recipe.source === 'hogar';
    return (
      <View key={key} style={styles.rowWrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Elegir ${r.recipe.title}`}
        onPress={() => {
          setQuery('');
          onPick(r.recipe);
        }}
        style={[styles.item, styles.flex, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={[styles.icon, { backgroundColor: softColor(cat.color) }]}>
          <Ionicons name={cat.icon} size={28} color={cat.color} />
        </View>
        <View style={styles.itemText}>
          <Text style={[styles.itemTitle, { color: theme.text }]}>{r.recipe.title}</Text>
          <Text style={[styles.itemMeta, { color: theme.textSecondary }]}>
            {cat.label}
            {minutes ? ` · ${minutes} min` : ''}
          </Text>
          {r.have > 0 ? (
            <Text style={[styles.itemMeta, { color: theme.primary, fontWeight: FontWeight.semibold }]}>
              Tienes {r.have} de {r.total}
            </Text>
          ) : null}
        </View>
      </Pressable>
      {editable ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Editar ${r.recipe.title}`}
          onPress={() => {
            setQuery('');
            onEdit(r.recipe);
          }}
          style={[styles.edit, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Ionicons name="pencil" size={26} color={theme.primary} />
        </Pressable>
      ) : null}
      </View>
    );
  }

  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: theme.background, paddingBottom: 24 + insets.bottom }]}>
          <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
          <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
            {!q && dishes.length > 1 ? (
              <Button
                title="Uno al azar"
                variant="secondary"
                onPress={() => {
                  setQuery('');
                  // Al azar entre los válidos para quienes comen (alergias y gustos ya filtrados).
                  onPick(dishes[Math.floor(Math.random() * dishes.length)]);
                }}
              />
            ) : null}
            {leftovers ? (
              <Button
                title="Sobras (no se cocina)"
                variant="secondary"
                onPress={() => {
                  setQuery('');
                  onPick(leftovers);
                }}
              />
            ) : null}
            {onCreate ? (
              <Button
                title="Crear mi receta"
                variant="secondary"
                onPress={() => {
                  setQuery('');
                  onCreate();
                }}
              />
            ) : null}
            {!q && top.length > 0 ? (
              <>
                <Text style={[styles.section, { color: theme.text }]}>Con lo que tienes</Text>
                {top.map((r) => renderRow(r, `top-${r.recipe.id}`))}
                <Text style={[styles.section, { color: theme.text }]}>Todos los platos</Text>
              </>
            ) : null}
            <TextField
              placeholder="Buscar un plato"
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
              returnKeyType="search"
            />
            {all.length === 0 ? (
              <Text style={[styles.empty, { color: theme.textSecondary }]}>
                {dishes.length === 0
                  ? 'No hay más platos que encajen con quienes comen. Prueba a quitar algún aviso en la pestaña Casa.'
                  : 'No hay ningún plato con ese nombre.'}
              </Text>
            ) : null}
            {all.map((r) => renderRow(r, r.recipe.id))}
          </ScrollView>
          <Button title="Cancelar" variant="secondary" onPress={close} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: Backdrop },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  title: { fontSize: FontSize.title, fontWeight: FontWeight.bold },
  section: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold, marginTop: Spacing.sm },
  list: { gap: Spacing.sm },
  rowWrap: { flexDirection: 'row', alignItems: 'stretch', gap: Spacing.sm },
  flex: { flex: 1 },
  edit: {
    width: TouchTarget + 16,
    borderWidth: 1,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { fontSize: FontSize.body, lineHeight: fs(26) },
  item: {
    minHeight: TouchTarget + 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  icon: { width: 52, height: 52, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  itemText: { flex: 1 },
  itemTitle: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold },
  itemMeta: { fontSize: FontSize.label },
});
