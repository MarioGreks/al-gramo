import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { preloadBlip } from './blip';
import { PucheritoTalk } from './PucheritoTalk';
import type { PucheritoMood } from './Pucherito';

type Say = (text: string, mood?: PucheritoMood) => void;
type Message = { id: number; text: string; mood: PucheritoMood };

const Context = createContext<{ say: Say }>({ say: () => {} });

/** Alto de la barra de pestañas (ver (tabs)/_layout): el aviso aparece justo encima. */
/** Segundos que se queda Pucherito en pantalla después de terminar de hablar. */
const STAY_MS = 4000;

/** Permite avisar al usuario desde cualquier pantalla: `const { say } = usePucherito(); say('...', 'happy')`. */
export function usePucherito() {
  return useContext(Context);
}

export function PucheritoProvider({ children }: { children: ReactNode }) {
  // Prepara el sonido al arrancar para que el primer bip suene a tiempo.
  useEffect(() => {
    preloadBlip();
  }, []);
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<Message | null>(null);
  const counter = useRef(0);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = null;
  }, []);

  const say = useCallback<Say>(
    (text, mood = 'happy') => {
      clearTimer();
      counter.current += 1;
      setMessage({ id: counter.current, text, mood });
    },
    [clearTimer],
  );

  const dismiss = useCallback(() => {
    clearTimer();
    setMessage(null);
  }, [clearTimer]);

  // Se va solo ~4 s después de terminar de hablar.
  const onDone = useCallback(() => {
    clearTimer();
    hideTimer.current = setTimeout(() => setMessage(null), STAY_MS);
  }, [clearTimer]);

  useEffect(() => clearTimer, [clearTimer]);

  const value = useMemo(() => ({ say }), [say]);

  return (
    <Context.Provider value={value}>
      {children}
      {message ? (
        <Animated.View
          key={message.id}
          entering={FadeInUp.duration(220)}
          exiting={FadeOutUp.duration(200)}
          pointerEvents="box-none"
          style={[styles.overlay, { top: insets.top + 8 }]}>
          {/* Arriba de la pantalla: nunca tapa la barra de pestañas. Tocar la tarjeta la cierra. */}
          <Pressable style={styles.card} onPress={dismiss} accessibilityHint="Toca para cerrar">
            <PucheritoTalk
              text={message.text}
              mood={message.mood}
              size={110}
              layout="row"
              onDone={onDone}
              onTickle={dismiss}
            />
          </Pressable>
        </Animated.View>
      ) : null}
    </Context.Provider>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', left: 12, right: 12 },
  card: {
    backgroundColor: 'rgba(251,246,236,0.96)',
    borderRadius: 28,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E7DCC6',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
});
