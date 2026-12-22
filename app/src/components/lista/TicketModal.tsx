import { KeyboardAvoidingView, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Pucherito } from '@/components/pucherito/Pucherito';
import { PucheritoThinking } from '@/components/pucherito/PucheritoThinking';
import { FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatPrice, ticketQuantity } from '@/lib/data';
import type { Ticket } from '@/lib/data/ticket';
import type { PhotoPhase } from '@/lib/useFridgePhoto';

type Props = {
  phase: PhotoPhase;
  ticket: Ticket | null;
  error: string | null;
  onRetry: () => void;
  onLibrary: () => void;
  onClose: () => void;
};

function Review({ ticket, onClose }: { ticket: Ticket; onClose: () => void }) {
  const theme = useTheme();
  return (
    <>
      <ScrollView contentContainerStyle={styles.list}>
        {ticket.lines.map((line, i) => (
          <View key={i} style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={styles.rowTop}>
              <Text style={[styles.name, { color: theme.text }]}>{line.product?.name ?? line.text}</Text>
              <Text style={[styles.price, { color: theme.text }]}>{formatPrice(line.price)}</Text>
            </View>
            <Text style={[styles.hint, { color: theme.textSecondary }]}>{ticketQuantity(line)}</Text>
          </View>
        ))}
      </ScrollView>
      <Text style={[styles.price, { color: theme.text }]}>Total: {formatPrice(ticket.total)}</Text>
      <Button title="Cerrar" onPress={onClose} />
    </>
  );
}

function Sheet({ phase, ticket, error, onRetry, onLibrary, onClose }: Props) {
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
        <Review ticket={ticket} onClose={onClose} />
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
          <Button title="Cancelar" variant="text" onPress={onClose} />
        </>
      )}
    </View>
  );
}

/** Hoja del ticket: lo lee y enseña sus líneas con producto, cantidad y precio. */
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
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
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
