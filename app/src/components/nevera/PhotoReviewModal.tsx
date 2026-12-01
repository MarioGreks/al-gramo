import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { PucheritoThinking } from '@/components/pucherito/PucheritoThinking';
import { Pucherito } from '@/components/pucherito/Pucherito';
import { FontSize, FontWeight, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { amountStep, formatPantryAmount } from '@/lib/data';
import type { PhotoMatch } from '@/lib/data/photo';
import type { Ingredient } from '@/lib/planner';
import type { PhotoPhase } from '@/lib/useFridgePhoto';

export type PhotoEntry = { ingredient: Ingredient; amount: number };

type Props = {
  visible: boolean;
  phase: PhotoPhase;
  matches: PhotoMatch[];
  error: string | null;
  /** Suma lo marcado a la nevera; lanza si falla (la hoja se queda abierta). */
  onAdd: (entries: PhotoEntry[]) => Promise<void>;
  /** Vuelve a abrir la cámara. */
  onRetry: () => void;
  /** Elegir una foto de la galería en vez de hacerla (solo en modo foto). */
  onLibrary?: () => void;
  onClose: () => void;
  /** 'photo' (por defecto) o 'voice': cambia los textos y quita la galería. */
  mode?: 'photo' | 'voice';
  /** Texto que se ha entendido del audio ("He entendido: …"). */
  transcript?: string;
};

type Row = { checked: boolean; amount: number };

function RoundButton({ symbol, label, onPress }: { symbol: string; label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.round,
        { backgroundColor: theme.primarySoft, borderColor: theme.primary },
        pressed && { opacity: 0.8 },
      ]}>
      <Text style={[styles.roundText, { color: theme.primary }]}>{symbol}</Text>
    </Pressable>
  );
}

function ReviewList({ matches, onAdd, onClose, transcript }: Pick<Props, 'matches' | 'onAdd' | 'onClose' | 'transcript'>) {
  const theme = useTheme();
  const [rows, setRows] = useState<Row[]>(() =>
    matches.map((m) => ({ checked: m.confidence >= 0.5, amount: m.amount })),
  );
  const [busy, setBusy] = useState(false);
  const patch = (i: number, p: Partial<Row>) => setRows((all) => all.map((r, k) => (k === i ? { ...r, ...p } : r)));
  const chosen = matches.flatMap((m, i) => (rows[i].checked && rows[i].amount > 0 ? [{ ingredient: m.ingredient, amount: rows[i].amount }] : []));

  async function add() {
    setBusy(true);
    try {
      await onAdd(chosen);
      onClose();
    } catch {
      // La pantalla ya avisa del error; la hoja se queda abierta para reintentar.
    }
    setBusy(false);
  }

  return (
    <>
      {transcript ? <Text style={[styles.hint, { color: theme.text }]}>He entendido: «{transcript}»</Text> : null}
      <Text style={[styles.hint, { color: theme.textSecondary }]}>Marca lo que sea correcto y ajusta las cantidades.</Text>
      <ScrollView contentContainerStyle={styles.list}>
        {matches.map((m, i) => {
          const { unit } = m.ingredient;
          const step = amountStep(unit);
          const row = rows[i];
          return (
            <View key={m.ingredient.id} style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: row.checked }}
                accessibilityLabel={m.ingredient.name}
                onPress={() => patch(i, { checked: !row.checked })}
                style={styles.rowTop}>
                <View style={[styles.box, { borderColor: theme.primary, backgroundColor: row.checked ? theme.primary : 'transparent' }]}>
                  {row.checked ? <Text style={styles.tick}>✓</Text> : null}
                </View>
                <Text style={[styles.name, { color: theme.text }]}>{m.ingredient.name}</Text>
              </Pressable>
              <View style={[styles.stepper, !row.checked && { opacity: 0.4 }]}>
                <RoundButton
                  symbol="−"
                  label={`Quitar ${formatPantryAmount(step, unit)} de ${m.ingredient.name}`}
                  onPress={() => patch(i, { amount: Math.max(step, row.amount - step) })}
                />
                <Text style={[styles.amount, { color: theme.text }]}>{formatPantryAmount(row.amount, unit)}</Text>
                <RoundButton
                  symbol="+"
                  label={`Añadir ${formatPantryAmount(step, unit)} de ${m.ingredient.name}`}
                  onPress={() => patch(i, { amount: row.amount + step })}
                />
              </View>
            </View>
          );
        })}
      </ScrollView>
      <Button
        title={`Añadir a la nevera (${chosen.length})`}
        onPress={() => void add()}
        disabled={chosen.length === 0}
        loading={busy}
      />
      <Button title="Cancelar" variant="text" onPress={onClose} disabled={busy} />
    </>
  );
}

function Sheet({ phase, matches, error, onAdd, onRetry, onLibrary, onClose, mode = 'photo', transcript }: Omit<Props, 'visible'>) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const voice = mode === 'voice';
  const empty = phase === 'error' || (phase === 'done' && matches.length === 0);

  return (
    <View style={[styles.sheet, { backgroundColor: theme.background, paddingBottom: 24 + insets.bottom }]}>
      <Text style={[styles.title, { color: theme.text }]}>{voice ? 'Lo que has dicho' : 'Foto de la nevera'}</Text>
      {phase === 'analyzing' ? (
        <View style={styles.center}>
          <PucheritoThinking size={120} text={voice ? 'Entendiendo lo que has dicho…' : 'Mirando la foto…'} />
        </View>
      ) : empty ? (
        <>
          <View style={styles.center}>
            <Pucherito size={120} mood={phase === 'error' ? 'worried' : 'idle'} />
            <Text style={[styles.status, { color: theme.text }]}>
              {phase === 'error'
                ? (error ?? (voice ? 'No se pudo entender el audio.' : 'No se pudo analizar la foto.'))
                : voice
                  ? `${transcript ? `He entendido: «${transcript}». ` : ''}No he reconocido nada que pueda apuntar. Prueba a hablar más cerca y más despacio.`
                  : 'No he reconocido nada que pueda apuntar. Prueba con más luz o más cerca.'}
            </Text>
          </View>
          <Button title={voice ? 'Probar otra vez' : 'Probar otra foto'} onPress={onRetry} />
          {!voice && onLibrary ? <Button title="Elegir de la galería" variant="secondary" onPress={onLibrary} /> : null}
          <Button title="Cancelar" variant="text" onPress={onClose} />
        </>
      ) : phase === 'done' ? (
        <ReviewList matches={matches} onAdd={onAdd} onClose={onClose} transcript={transcript} />
      ) : null}
    </View>
  );
}

/** Hoja de revisión de la foto: analiza, enseña lo reconocido y añade a la nevera lo que se confirme. */
export function PhotoReviewModal({ visible, ...rest }: Props) {
  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={rest.onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>{visible ? <Sheet {...rest} /> : null}</KeyboardAvoidingView>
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
  hint: { fontSize: FontSize.body },
  center: { alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.md },
  status: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.semibold, textAlign: 'center' },
  list: { gap: Spacing.sm },
  row: { borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md, gap: Spacing.sm },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: TouchTarget },
  box: { width: 36, height: 36, borderRadius: 8, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  tick: { color: '#FFFFFF', fontSize: 24, fontWeight: FontWeight.bold, lineHeight: 28 },
  name: { flex: 1, fontSize: FontSize.bodyLarge, fontWeight: FontWeight.semibold },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  amount: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold },
  round: { width: 56, height: 56, borderRadius: Radius.md, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  roundText: { fontSize: 32, fontWeight: FontWeight.bold, lineHeight: 38 },
});
