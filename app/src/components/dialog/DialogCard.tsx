import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  AccessibilityInfo,
  findNodeHandle,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { Pucherito } from '@/components/pucherito/Pucherito';
import { FontSize, FontWeight, Spacing } from '@/constants/theme';
import { fs } from '@/lib/fontScale';
import { useTheme } from '@/hooks/use-theme';

import type { DialogRequest } from './dialogBus';

const DURATION = 180;
const PUCHERITO_SIZE = 72;
/** Milisegundos por letra cuando Pucherito «escribe» el mensaje. */
const TYPE_MS = 24;

type Props = {
  request: DialogRequest;
  onAnswer: (value: unknown) => void;
};

/** Fondo oscurecido y tarjeta centrada con título, mensaje y botones apilados a lo ancho. */
export function DialogCard({ request, onAnswer }: Props) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const progress = useSharedValue(reduced ? 1 : 0);
  const titleRef = useRef<ComponentRef<typeof Text>>(null);

  useEffect(() => {
    if (!reduced) {
      progress.set(withTiming(1, { duration: DURATION, easing: Easing.out(Easing.quad) }));
    }
    // El lector de pantalla empieza por el título.
    const timer = setTimeout(() => {
      const node = titleRef.current ? findNodeHandle(titleRef.current) : null;
      if (node) AccessibilityInfo.setAccessibilityFocus(node);
    }, 250);
    return () => clearTimeout(timer);
  }, [progress, reduced]);

  // Con Pucherito, el mensaje aparece letra a letra, como en un juego. Tocarlo lo muestra entero.
  const message = request.message ?? '';
  const typing = Boolean(request.mood) && !reduced && message.length > 0;
  const [shown, setShown] = useState(typing ? 0 : message.length);
  useEffect(() => {
    if (!typing) return;
    const timer = setInterval(() => {
      setShown((n) => {
        if (n >= message.length) {
          clearInterval(timer);
          return n;
        }
        return n + 1;
      });
    }, TYPE_MS);
    return () => clearInterval(timer);
  }, [typing, message]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: 0.96 + 0.04 * progress.get() }],
  }));

  return (
    <View style={styles.root} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]} />
      <Animated.View
        accessibilityRole="alert"
        style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, cardStyle]}>
        <ScrollView
          bounces={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}>
          {request.mood ? (
            <View style={styles.mascot}>
              <Pucherito size={PUCHERITO_SIZE} mood={request.mood} />
            </View>
          ) : null}
          <Text
            ref={titleRef}
            accessible
            accessibilityRole="header"
            style={[styles.title, { color: theme.text }]}>
            {request.title}
          </Text>
          {message ? (
            <Pressable
              disabled={shown >= message.length}
              onPress={() => setShown(message.length)}
              accessible
              accessibilityLabel={message}>
              {/* El resto va transparente para que el texto no cambie de sitio mientras se escribe. */}
              <Text style={[styles.message, { color: theme.textSecondary }]}>
                {message.slice(0, shown)}
                <Text style={styles.hidden}>{message.slice(shown)}</Text>
              </Text>
            </Pressable>
          ) : null}
          <View style={styles.buttons}>
            {request.buttons.map((b, i) => (
              <Button
                key={`${i}-${b.text}`}
                title={b.text}
                variant={b.style === 'cancel' ? 'text' : b.style === 'destructive' ? 'danger' : 'primary'}
                onPress={() => onAnswer(b.value)}
              />
            ))}
          </View>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', paddingHorizontal: Spacing.lg },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.55)' },
  card: {
    borderRadius: 28,
    borderWidth: 1,
    maxHeight: '88%',
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  content: { padding: Spacing.lg, gap: Spacing.sm },
  mascot: { alignItems: 'center', marginBottom: Spacing.xs },
  title: { fontSize: fs(22), fontWeight: FontWeight.bold, textAlign: 'center' },
  message: { fontSize: FontSize.body, lineHeight: fs(26), textAlign: 'center' },
  hidden: { color: 'transparent' },
  buttons: { gap: Spacing.sm, marginTop: Spacing.md },
});
