import { useState } from 'react';
import { KeyboardAvoidingView, Modal, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { dialog } from '@/components/dialog/DialogProvider';
import { KeyboardAwareScrollView } from '@/components/KeyboardAwareScrollView';
import { SwitchRow } from '@/components/SwitchRow';
import { TextField } from '@/components/TextField';
import { Backdrop, FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { PREP_OPTIONS, budgetToText, parseBudgetText, prepText, type MenuPrefs } from '@/lib/menuPrefs';

type Props = {
  visible: boolean;
  /** Filtros que se muestran al abrir (los efectivos de la semana). */
  prefs: MenuPrefs;
  /** Usar solo esta semana. */
  onUseWeek: (prefs: MenuPrefs) => Promise<void>;
  /** Guardar para el hogar. Debe lanzar si falla. */
  onSaveForever: (prefs: MenuPrefs) => Promise<void>;
  onClose: () => void;
};

function TimeOptions({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number | null) => void }) {
  const theme = useTheme();
  return (
    <View style={styles.group}>
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
      <View style={styles.options}>
        {PREP_OPTIONS.map((m) => (
          <Chip key={m ?? 'none'} label={prepText(m)} selected={value === m} onPress={() => onChange(m)} />
        ))}
      </View>
    </View>
  );
}

function Sheet({ prefs, onUseWeek, onSaveForever, onClose }: Omit<Props, 'visible'>) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [weekday, setWeekday] = useState(prefs.maxPrepWeekday);
  const [weekend, setWeekend] = useState(prefs.maxPrepWeekend);
  const [budgetText, setBudgetText] = useState(budgetToText(prefs.weeklyBudget));
  const [pantryFirst, setPantryFirst] = useState(prefs.pantryFirst);
  const [busy, setBusy] = useState(false);

  const budget = parseBudgetText(budgetText);
  const invalid = budget === undefined;
  const draft = (): MenuPrefs => ({
    maxPrepWeekday: weekday,
    maxPrepWeekend: weekend,
    weeklyBudget: budget ?? null,
    pantryFirst,
  });

  async function run(action: (p: MenuPrefs) => Promise<void>) {
    if (invalid) return;
    setBusy(true);
    try {
      await action(draft());
      onClose();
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
    <View style={[styles.sheet, { backgroundColor: theme.background, paddingBottom: 24 + insets.bottom }]}>
      <KeyboardAwareScrollView contentContainerStyle={styles.content} avoidKeyboard={false} fill={false}>
        <Text style={[styles.title, { color: theme.text }]}>Ajustes del menú</Text>
        <SwitchRow
          label="Aprovechar lo que hay en casa"
          hint="Al generar el menú, elige sobre todo platos con lo que ya tenéis en la nevera."
          value={pantryFirst}
          onChange={setPantryFirst}
        />
        <TimeOptions label="Tiempo máximo entre semana" value={weekday} onChange={setWeekday} />
        <TimeOptions label="Tiempo máximo en fin de semana" value={weekend} onChange={setWeekend} />
        <View style={styles.group}>
          <TextField
            label="Presupuesto máximo de la compra (€)"
            value={budgetText}
            onChangeText={setBudgetText}
            keyboardType="decimal-pad"
            placeholder="Por ejemplo, 60"
          />
          <View style={styles.options}>
            <Chip label="Sin límite" selected={budgetText.trim() === ''} onPress={() => setBudgetText('')} />
          </View>
          {invalid ? (
            <Text style={[styles.error, { color: theme.accent }]}>Escribe un importe mayor que 0, por ejemplo 60.</Text>
          ) : null}
        </View>
        <Button title="Usar solo esta semana" onPress={() => void run(onUseWeek)} disabled={invalid} loading={busy} />
        <Button title="Guardar para siempre" variant="secondary" onPress={() => void run(onSaveForever)} disabled={invalid || busy} />
        <Button title="Cancelar" variant="text" onPress={onClose} disabled={busy} />
      </KeyboardAwareScrollView>
    </View>
  );
}

/** Hoja para ajustar si se aprovecha la nevera, el tiempo de preparación y el presupuesto del menú. */
export function PrefsSheet(props: Props) {
  const { visible, onClose } = props;
  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        {visible ? <Sheet {...props} /> : null}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: Backdrop },
  sheet: {
    maxHeight: '92%',
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    padding: Spacing.lg,
  },
  content: { gap: Spacing.md },
  title: { fontSize: FontSize.title, fontWeight: FontWeight.bold },
  group: { gap: Spacing.sm },
  label: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  error: { fontSize: FontSize.body, fontWeight: FontWeight.semibold },
});
