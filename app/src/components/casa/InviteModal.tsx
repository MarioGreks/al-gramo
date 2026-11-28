import { Modal, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';

import { Button } from '@/components/Button';
import { FontSize, FontWeight, Spacing } from '@/constants/theme';
import { fsm } from '@/lib/fontScale';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  visible: boolean;
  code: string;
  isAdmin: boolean;
  busy: boolean;
  onChangeCode: () => void;
  onClose: () => void;
};

/** Pantalla completa con el QR grande y el código para invitar a alguien al hogar. */
export function InviteModal({ visible, code, isAdmin, busy, onChangeCode, onClose }: Props) {
  const theme = useTheme();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
        <View style={styles.content}>
          <Text style={[styles.title, { color: theme.text }]}>Invitar a alguien</Text>
          <Text style={[styles.hint, { color: theme.textSecondary }]}>
            Que escanee este QR desde su móvil, o que escriba el código.
          </Text>
          <View style={styles.qrBox}>
            <QRCode value={`algramo://unirse?codigo=${code}`} size={260} />
          </View>
          <Text selectable style={[styles.code, { color: theme.primary }]}>
            {code}
          </Text>
        </View>
        <View style={styles.actions}>
          {isAdmin ? <Button title="Cambiar código" variant="secondary" onPress={onChangeCode} loading={busy} /> : null}
          <Button title="Cerrar" onPress={onClose} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, padding: Spacing.md },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  title: { fontSize: FontSize.title, fontWeight: FontWeight.bold },
  hint: { fontSize: FontSize.bodyLarge, textAlign: 'center' },
  qrBox: { backgroundColor: '#FFFFFF', padding: Spacing.md, borderRadius: Spacing.md },
  code: { fontSize: fsm(56), fontWeight: FontWeight.bold, letterSpacing: 8 },
  actions: { gap: Spacing.sm },
});
