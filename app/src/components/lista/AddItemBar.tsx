import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import { Spacing } from '@/constants/theme';

type Props = {
  onAdd: (name: string) => Promise<void>;
  /** Al tocar el campo (la pantalla lo usa para desplazarse hasta él). */
  onFocus?: () => void;
};

/** Campo y botón para añadir algo suelto ("Papel de cocina"). */
export function AddItemBar({ onAdd, onFocus }: Props) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    const name = text.trim();
    if (!name || busy) return;
    setBusy(true);
    try {
      await onAdd(name);
      setText('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.box}>
      <TextField
        label="Añadir algo suelto"
        placeholder="Por ejemplo: papel de cocina"
        value={text}
        onChangeText={setText}
        onSubmitEditing={() => void submit()}
        returnKeyType="done"
        onFocus={onFocus}
        maxLength={80}
      />
      <Button title="Añadir" variant="secondary" onPress={() => void submit()} disabled={!text.trim()} loading={busy} />
    </View>
  );
}

const styles = StyleSheet.create({ box: { gap: Spacing.sm } });
