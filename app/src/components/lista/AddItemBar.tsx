import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import { Spacing } from '@/constants/theme';

type Props = {
  onAdd: (name: string) => Promise<void>;
  /** Al tocar el campo (la pantalla lo usa para desplazarse hasta él). */
  onFocus?: () => void;
  /** Pone el cursor en el campo cada vez que sube (0 = no). */
  focusRequest?: number;
};

/** Campo y botón para añadir algo suelto ("Papel de cocina"). */
export function AddItemBar({ onAdd, onFocus, focusRequest = 0 }: Props) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (focusRequest) input.current?.focus();
  }, [focusRequest]);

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
        ref={input}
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
