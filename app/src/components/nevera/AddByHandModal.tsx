import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import { FontSize, FontWeight, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { amountStep, formatPantryAmount, searchIngredients } from '@/lib/data';
import type { Ingredient } from '@/lib/planner';

import { AmountStepper } from './AmountStepper';

type Props = {
  visible: boolean;
  ingredients: Ingredient[];
  /** Ingrediente ya elegido al abrir (con la cantidad vacía). */
  initialIngredient?: Ingredient | null;
  onAdd: (ingredient: Ingredient, amount: number) => Promise<void>;
  onClose: () => void;
};

function AddSheet({ ingredients, initialIngredient = null, onAdd, onClose }: Omit<Props, 'visible'>) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<Ingredient | null>(initialIngredient);
  const [amount, setAmount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const results = useMemo(() => searchIngredients(ingredients, query), [ingredients, query]);

  function choose(ingredient: Ingredient) {
    setChosen(ingredient);
    setAmount(amountStep(ingredient.unit) * (ingredient.unit === 'ud' ? 1 : 4));
  }

  async function add() {
    if (!chosen || !amount || amount <= 0) return;
    setBusy(true);
    try {
      await onAdd(chosen, amount);
      onClose();
    } catch {
      // La pantalla ya avisa del error; la hoja se queda abierta para reintentar.
    }
    setBusy(false);
  }

  return (
    <View style={[styles.sheet, { backgroundColor: theme.background, paddingBottom: 24 + insets.bottom }]}>
      <Text style={[styles.title, { color: theme.text }]}>Añadir algo a mano</Text>
      {chosen ? (
        <>
          <Text style={[styles.chosen, { color: theme.primary }]}>{chosen.name}</Text>
          <AmountStepper key={chosen.id} unit={chosen.unit} value={amount} onChange={setAmount} />
          <Text style={[styles.hint, { color: theme.textSecondary }]}>
            Si ya hay, se suma {amount ? formatPantryAmount(amount, chosen.unit) : 'lo que pongas'}.
          </Text>
          <Button title="Añadir a la nevera" onPress={() => void add()} disabled={!amount || amount <= 0} loading={busy} />
          <Button title="Elegir otra cosa" variant="secondary" onPress={() => setChosen(null)} disabled={busy} />
        </>
      ) : (
        <>
          <TextField
            label="¿Qué quieres añadir?"
            placeholder="Escribe al menos 2 letras"
            value={query}
            onChangeText={setQuery}
            autoFocus
            maxLength={40}
          />
          <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
            {query.trim().length >= 2 && results.length === 0 ? (
              <Text style={[styles.hint, { color: theme.textSecondary }]}>No encuentro nada con ese nombre.</Text>
            ) : null}
            {results.map((i) => (
              <Pressable
                key={i.id}
                accessibilityRole="button"
                accessibilityLabel={`Elegir ${i.name}`}
                onPress={() => choose(i)}
                style={[styles.item, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <Text style={[styles.itemName, { color: theme.text }]}>{i.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}
      <Button title="Cancelar" variant="secondary" onPress={onClose} disabled={busy} />
    </View>
  );
}

/** Hoja para añadir a mano: buscador del catálogo (2 letras como mínimo) y cantidad. */
export function AddByHandModal({ visible, ...rest }: Props) {
  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={rest.onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>{visible ? <AddSheet {...rest} /> : null}</KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  title: { fontSize: FontSize.title, fontWeight: FontWeight.bold },
  chosen: { fontSize: FontSize.title - 4, fontWeight: FontWeight.bold },
  hint: { fontSize: FontSize.body, textAlign: 'center' },
  list: { gap: Spacing.sm },
  item: {
    minHeight: TouchTarget,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
  },
  itemName: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.semibold },
});
