import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Pucherito } from '@/components/pucherito/Pucherito';
import { Backdrop, FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { MAX_VOICE_SECONDS, type VoicePhase } from '@/lib/useFridgeVoice';

const BUTTON = 132;
// Por debajo de este tiempo, soltar se entiende como un toque (grabación "toca para parar").
const HOLD_MS = 600;

type Props = {
  visible: boolean;
  phase: VoicePhase;
  seconds: number;
  /** Nivel de voz de 0 a 1. */
  level: number;
  hint: string | null;
  onStart: () => void;
  onStop: () => void;
  onClose: () => void;
};

/** Hoja para grabar: mantener pulsado para hablar, o tocar para empezar y tocar para parar. */
export function VoiceRecordSheet({ visible, ...rest }: Props) {
  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={rest.onClose}>
      <View style={styles.backdrop}>{visible ? <Sheet {...rest} /> : null}</View>
    </Modal>
  );
}

function Sheet({ phase, seconds, level, hint, onStart, onStop, onClose }: Omit<Props, 'visible'>) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const recording = phase === 'recording';
  const pressedAt = useRef(0);
  const [tapMode, setTapMode] = useState(false);
  const secondPress = useRef(false);

  // Aro que late con la voz (nivel) y un pulso suave mientras graba.
  const pulse = useSharedValue(0);
  const ring = useSharedValue(0);
  useEffect(() => {
    ring.value = withTiming(recording ? level : 0, { duration: 120 });
  }, [level, recording, ring]);
  useEffect(() => {
    pulse.value = recording
      ? withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0, { duration: 700 })), -1)
      : withTiming(0, { duration: 150 });
  }, [recording, pulse]);
  const ringStyle = useAnimatedStyle(() => ({
    opacity: recording ? 0.25 + ring.value * 0.35 : 0,
    transform: [{ scale: 1 + pulse.value * 0.08 + ring.value * 0.45 }],
  }));

  function pressIn() {
    pressedAt.current = Date.now();
    if (phase === 'ready') {
      setTapMode(false);
      secondPress.current = false;
      onStart();
    } else if (recording) {
      secondPress.current = true;
    }
  }

  function pressOut() {
    if (secondPress.current) {
      secondPress.current = false;
      setTapMode(false);
      onStop();
      return;
    }
    if (!recording && phase !== 'ready') return;
    if (Date.now() - pressedAt.current >= HOLD_MS) {
      onStop();
    } else {
      setTapMode(true); // Toque corto: sigue grabando hasta el siguiente toque.
    }
  }

  const label = recording
    ? tapMode
      ? 'Toca para terminar'
      : 'Suelta para terminar'
    : 'Mantén pulsado para hablar';
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <View style={[styles.sheet, { backgroundColor: theme.background, paddingBottom: 24 + insets.bottom }]}>
      <Text style={[styles.title, { color: theme.text }]}>Decirlo</Text>
      <View style={styles.center}>
        <Pucherito size={110} mood="thinking" />
        <Text style={[styles.prompt, { color: theme.text }]}>
          Dime qué tienes, por ejemplo: «seis huevos y un litro de leche»
        </Text>
      </View>
      <View style={styles.micArea}>
        <Animated.View style={[styles.ring, { backgroundColor: theme.primary }, ringStyle]} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={recording ? 'Parar la grabación' : 'Mantén pulsado para hablar, o toca para empezar a grabar'}
          onPressIn={pressIn}
          onPressOut={pressOut}
          style={[styles.mic, { backgroundColor: recording ? theme.accent : theme.primary }]}>
          <Text style={[styles.micIcon, { color: recording ? theme.onAccent : theme.onPrimary }]}>{recording ? '■' : '🎤'}</Text>
        </Pressable>
      </View>
      <Text style={[styles.status, { color: theme.text }]}>
        {recording ? `Te escucho… ${clock} de ${MAX_VOICE_SECONDS} s` : label}
      </Text>
      <Text style={[styles.hint, { color: hint ? theme.accent : theme.textSecondary }]}>
        {hint ?? (recording ? label : 'O toca una vez para empezar y otra vez para parar.')}
      </Text>
      <Button title="Cancelar" variant="text" onPress={onClose} />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: Backdrop },
  sheet: {
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  title: { fontSize: FontSize.title, fontWeight: FontWeight.bold },
  center: { alignItems: 'center', gap: Spacing.sm },
  prompt: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.semibold, textAlign: 'center' },
  micArea: { alignItems: 'center', justifyContent: 'center', height: BUTTON * 1.7 },
  ring: { position: 'absolute', width: BUTTON, height: BUTTON, borderRadius: BUTTON / 2 },
  mic: { width: BUTTON, height: BUTTON, borderRadius: BUTTON / 2, alignItems: 'center', justifyContent: 'center' },
  micIcon: { fontSize: 56, lineHeight: 68 },
  status: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold, textAlign: 'center' },
  hint: { fontSize: FontSize.body, textAlign: 'center' },
});
