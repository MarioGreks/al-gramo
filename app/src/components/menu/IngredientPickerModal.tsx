import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AmountStepper } from '@/components/nevera/AmountStepper';
import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import { FontSize, FontWeight, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { amountStep, searchIngredients } from '@/lib/data';
import type { Ingredient } from '@/lib/planner';

type Props = {
  visible: boolean;
  ingredients: Ingredient[];
  servings: number;
  onAdd: (ingredient: Ingredient, amount: number) => void;
  onClose: () => void;
};

function Sheet({ ingredients, servings, onAdd, onClose }: Omit<Props, 'visible'>) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<Ingredient | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const results = useMemo(() => searchIngredients(ingredients, query), [ingredients, query]);

  return (
    <View style={[styles.sheet, { backgroundColor: theme.background, paddingBottom: 24 + insets.bottom }]}>
      <Text style={[styles.title, { color: theme.text }]}>Añadir ingrediente</Text>
      {chosen ? (
        <>
          <Text style={[styles.chosen, { color: theme.primary }]}>{chosen.name}</Text>
          <Text style={[styles.hint, { color: theme.textSecondary }]}>Cantidad para {servings} personas</Text>
          <AmountStepper key={chosen.id} unit={chosen.unit} value={amount} onChange={setAmount} />
          <Button
            title="Añadir a la receta"
            disabled={!amount || amount <= 0}
            onPress={() => {
              if (amount) onAdd(chosen, amount);
            }}
          />
          <Button title="Elegir otro" variant="secondary" onPress={() => setChosen(null)} />
        </>
      ) : (
        <>
          <TextField
            label="¿Qué ingrediente?"
            placeholder="Escribe al menos 2 letras"
            value={query}
            onChangeText={setQuery}
            autoFocus
            maxLength={40}
          />
          <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
            {query.trim().length >= 2 && results.length === 0 ? (
              <Text style={[styles.hint, { color: theme.textSecondary }]}>
                No encuentro nada. Puedes escribirlo a mano en la receta.
              </Text>
            ) : null}
            {results.map((i) => (
              <Pressable
                key={i.id}
                accessibilityRole="button"
                accessibilityLabel={`Elegir ${i.name}`}
                onPress={() => {
                  setChosen(i);
                  setAmount(amountStep(i.unit) * (i.unit === 'ud' ? 1 : 4));
                }}
                style={[styles.item, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <Text style={[styles.itemName, { color: theme.text }]}>{i.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}
      <Button title="Cancelar" variant="secondary" onPress={onClose} />
    </View>
  );
}

/** Hoja para elegir un ingrediente del catálogo y su cantidad (para las personas de la receta). */
export function IngredientPickerModal({ visible, ...rest }: Props) {
  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={rest.onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        {visible ? <Sheet {...rest} /> : null}
      </KeyboardAvoidingView>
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
