import { useState } from 'react';
import { KeyboardAvoidingView, Modal, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { NeveraItem } from '@/lib/data';

import { AmountStepper } from './AmountStepper';

type Props = {
  /** null = cerrada. */
  item: NeveraItem | null;
  onSave: (item: NeveraItem, amount: number) => Promise<void>;
  onRemove: (item: NeveraItem) => Promise<void>;
  onClose: () => void;
};

function EditSheet({ item, onSave, onRemove, onClose }: Props & { item: NeveraItem }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [amount, setAmount] = useState<number | null>(item.amount);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
      onClose();
    } catch {
      // La pantalla ya avisa del error; la hoja se queda abierta para reintentar.
    }
    setBusy(false);
  }

  return (
    <View style={[styles.sheet, { backgroundColor: theme.background, paddingBottom: 24 + insets.bottom }]}>
      <Text style={[styles.title, { color: theme.text }]}>{item.name}</Text>
      <Text style={[styles.hint, { color: theme.textSecondary }]}>¿Cuánto os queda de verdad?</Text>
      <AmountStepper unit={item.unit} value={amount} onChange={setAmount} />
      <Button
        title="Guardar"
        onPress={() => void run(() => onSave(item, amount ?? 0))}
        disabled={amount === null}
        loading={busy}
      />
      <Button title="Ya no queda" variant="danger" onPress={() => void run(() => onRemove(item))} disabled={busy} />
      <Button title="Cancelar" variant="text" onPress={onClose} disabled={busy} />
    </View>
  );
}

/** Hoja para corregir la cantidad de algo de la nevera, o quitarlo si ya no queda. */
export function EditAmountModal(props: Props) {
  const { item, onClose } = props;
  return (
    <Modal visible={item !== null} animationType="slide" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        {item ? <EditSheet key={item.ingredientId} {...props} item={item} /> : null}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  title: { fontSize: FontSize.title, fontWeight: FontWeight.bold },
  hint: { fontSize: FontSize.body },
});
