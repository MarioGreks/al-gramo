import { useState } from 'react';
import { KeyboardAvoidingView, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Pucherito } from '@/components/pucherito/Pucherito';
import { PucheritoThinking } from '@/components/pucherito/PucheritoThinking';
import { TextField } from '@/components/TextField';
import { Backdrop, FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  alreadyStored,
  canStore,
  formatDayShort,
  formatPantryAmount,
  formatPrice,
  formatWeekRangeShort,
  parseAmount,
  purchaseDate,
  ticketQuantity,
  ticketTotal,
  toDateString,
  type ShoppingEntry,
} from '@/lib/data';
import type { Ticket } from '@/lib/data/ticket';
import type { TicketLine } from '@/lib/data/ticketMatch';
import { ticketGap } from '@/lib/data/ticketParse';
import type { PhotoPhase } from '@/lib/useFridgePhoto';

type Props = {
  phase: PhotoPhase;
  ticket: Ticket | null;
  error: string | null;
  /** Lunes de la semana a la que se apunta. */
  week: string;
  /** Lista de esa semana, para no contar dos veces lo ya marcado. */
  entries: ShoppingEntry[];
  /** Guarda el ticket; lanza si falla (la hoja se queda abierta). */
  onSave: (ticket: Ticket, total: number, stored: TicketLine[]) => Promise<void>;
  onRetry: () => void;
  onLibrary: () => void;
  /** Lee la misma foto con Gemini, si el móvil la ha leído mal. */
  onGemini: () => void;
  onClose: () => void;
};

function Review({ ticket, week, entries, onSave, onRetry, onGemini, onClose }: Pick<Props, 'week' | 'entries' | 'onSave' | 'onRetry' | 'onGemini' | 'onClose'> & { ticket: Ticket }) {
  const theme = useTheme();
  /** Lo que el usuario ha cambiado a mano: índice de la línea → a la nevera. */
  const [chosen, setChosen] = useState<Record<number, boolean>>({});
  const [text, setText] = useState(() => ticketTotal(ticket).toFixed(2).replace('.', ','));
  const [busy, setBusy] = useState(false);
  const total = parseAmount(text);
  const gap = ticketGap(ticket);
  const toPantry = ticket.lines.map((l, i) => chosen[i] ?? (l.toPantry && !alreadyStored(l, entries)));

  async function save() {
    if (!total || busy) return;
    setBusy(true);
    try {
      await onSave(ticket, total, ticket.lines.filter((_, i) => toPantry[i]));
      onClose();
    } catch {
      // La pantalla ya avisa del error; la hoja se queda abierta para reintentar.
    }
    setBusy(false);
  }

  return (
    <>
      <Text style={[styles.hint, { color: theme.textSecondary }]}>
        Compra del {formatDayShort(purchaseDate(ticket.date, toDateString(new Date())))}. Se apunta en la semana{' '}
        {formatWeekRangeShort(week)}.
      </Text>
      {gap ? (
        <Text style={[styles.hint, { color: theme.text }]}>
          Las líneas no suman el total: {gap > 0 ? 'faltan' : 'sobran'} {formatPrice(Math.abs(gap))}. Repásalas antes de guardar.
        </Text>
      ) : null}
      <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
        {ticket.lines.map((line, i) => (
          <View key={i} style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={styles.rowTop}>
              <Text style={[styles.name, { color: theme.text }]}>{line.product?.name ?? line.text}</Text>
              <Text style={[styles.price, { color: theme.text }]}>{formatPrice(line.price)}</Text>
            </View>
            <Text style={[styles.hint, { color: theme.textSecondary }]}>{ticketQuantity(line)}</Text>
            {line.ingredient && canStore(line) ? (
              <>
                <Chip
                  compact
                  label={
                    toPantry[i]
                      ? `A la nevera: ${line.ingredient.name}, ${formatPantryAmount(line.amount, line.ingredient.unit)}`
                      : 'Solo gasto'
                  }
                  selected={toPantry[i]}
                  onPress={() => setChosen((c) => ({ ...c, [i]: !toPantry[i] }))}
                />
                {!toPantry[i] && alreadyStored(line, entries) ? (
                  <Text style={[styles.hint, { color: theme.textSecondary }]}>Ya entró en la nevera al marcarlo en la lista.</Text>
                ) : null}
              </>
            ) : (
              <Text style={[styles.hint, { color: theme.textSecondary }]}>Solo gasto</Text>
            )}
          </View>
        ))}
        <TextField
          label={ticket.total ? 'Total pagado (€)' : 'Total pagado (€), sumando las líneas'}
          value={text}
          onChangeText={setText}
          keyboardType="decimal-pad"
          returnKeyType="done"
          maxLength={8}
        />
        <Text style={[styles.hint, { color: theme.textSecondary }]}>¿Se ha leído mal?</Text>
        <Button title="Repetir la foto" variant="secondary" onPress={onRetry} disabled={busy} />
        <Button title="Leer con Gemini" variant="secondary" onPress={onGemini} disabled={busy} />
      </ScrollView>
      <Button title="Guardar la compra" onPress={() => void save()} disabled={!total} loading={busy} />
      <Button title="Cancelar" variant="text" onPress={onClose} disabled={busy} />
    </>
  );
}

function Sheet({ phase, ticket, error, week, entries, onSave, onRetry, onLibrary, onGemini, onClose }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const readable = phase === 'done' && ticket !== null && ticket.lines.length > 0;
  return (
    <View style={[styles.sheet, { backgroundColor: theme.background, paddingBottom: 24 + insets.bottom }]}>
      <Text style={[styles.title, { color: theme.text }]}>{(readable && ticket.store) || 'Ticket de compra'}</Text>
      {phase === 'analyzing' ? (
        <View style={styles.center}>
          <PucheritoThinking size={120} text="Leyendo el ticket…" />
        </View>
      ) : readable ? (
        <Review ticket={ticket} week={week} entries={entries} onSave={onSave} onRetry={onRetry} onGemini={onGemini} onClose={onClose} />
      ) : (
        <>
          <View style={styles.center}>
            <Pucherito size={120} mood={phase === 'error' ? 'worried' : 'idle'} />
            <Text style={[styles.status, { color: theme.text }]}>
              {error ?? 'No he podido leer ninguna línea. Prueba con el ticket estirado, entero y con buena luz.'}
            </Text>
          </View>
          <Button title="Probar otra foto" onPress={onRetry} />
          <Button title="Elegir de la galería" variant="secondary" onPress={onLibrary} />
          <Button title="Leer con Gemini" variant="secondary" onPress={onGemini} />
          <Button title="Cancelar" variant="text" onPress={onClose} />
        </>
      )}
    </View>
  );
}

/** Hoja del ticket: enseña sus líneas, deja elegir qué va a la nevera y guarda la compra de la semana. */
export function TicketModal(props: Props) {
  const visible = props.phase !== 'idle';
  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={props.onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        {visible ? <Sheet {...props} /> : null}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: Backdrop },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  title: { fontSize: FontSize.title, fontWeight: FontWeight.bold },
  hint: { fontSize: FontSize.label },
  center: { alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.md },
  status: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.semibold, textAlign: 'center' },
  list: { gap: Spacing.sm },
  row: { borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md, gap: Spacing.xs },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.sm },
  name: { flex: 1, fontSize: FontSize.body, fontWeight: FontWeight.semibold },
  price: { fontSize: FontSize.body, fontWeight: FontWeight.bold },
});
