import { useState } from 'react';
import { KeyboardAvoidingView, Modal, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import { FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { parseAmount, type ShoppingEntry } from '@/lib/data';

type Props = {
  /** null = cerrada. */
  entry: ShoppingEntry | null;
  /** price null = quitar el precio. */
  onSave: (entry: ShoppingEntry, price: number | null) => Promise<void>;
  onClose: () => void;
};

function PriceSheet({ entry, onSave, onClose }: Props & { entry: ShoppingEntry }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState(entry.price ? String(entry.price).replace('.', ',') : '');
  const [busy, setBusy] = useState(false);
  const price = parseAmount(text);
  const invalid = text.trim() !== '' && price === null;

  async function save() {
    if (invalid || busy) return;
    setBusy(true);
    try {
      await onSave(entry, price);
      onClose();
    } catch {
      // La pantalla ya avisa del error; la hoja se queda abierta para reintentar.
    }
    setBusy(false);
  }

  return (
    <View style={[styles.sheet, { backgroundColor: theme.background, paddingBottom: 24 + insets.bottom }]}>
      <Text style={[styles.title, { color: theme.text }]}>{entry.name}</Text>
      <TextField
        label="Precio en euros (vacío para quitarlo)"
        placeholder="Por ejemplo: 2,50"
        value={text}
        onChangeText={setText}
        onSubmitEditing={() => void save()}
        keyboardType="decimal-pad"
        returnKeyType="done"
        maxLength={8}
        autoFocus
      />
      <Button title="Guardar" onPress={() => void save()} disabled={invalid} loading={busy} />
      <Button title="Cancelar" variant="text" onPress={onClose} disabled={busy} />
    </View>
  );
}

/** Hoja para poner, corregir o quitar el precio de una cosa suelta. */
export function PriceModal(props: Props) {
  const { entry, onClose } = props;
  return (
    <Modal visible={entry !== null} animationType="slide" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        {entry ? <PriceSheet key={entry.id} {...props} entry={entry} /> : null}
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
});
