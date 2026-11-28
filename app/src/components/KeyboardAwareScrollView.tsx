import {
  createContext,
  useCallback,
  useEffect,
  useRef,
  type ComponentRef,
  type ReactNode,
} from 'react';
import { Dimensions, Keyboard, StyleSheet, TextInput, View, type ScrollViewProps } from 'react-native';
import Animated, {
  useAnimatedKeyboard,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';

/** Margen que se deja entre el campo enfocado y el borde visible de la lista. */
const FIELD_MARGIN = 24;

/** Avisa al desplazamiento de que un campo ha cogido el foco (lo usa TextField). */
export const FocusScrollContext = createContext<(() => void) | null>(null);

type Props = Omit<ScrollViewProps, 'onScroll'> & {
  children?: ReactNode;
  /** Posición de desplazamiento en el hilo de UI, por si la pantalla quiere reaccionar a ella. */
  scrollY?: SharedValue<number>;
  /**
   * Deja un hueco inferior igual al teclado (por defecto sí). Ponlo a false dentro de un Modal
   * que ya usa KeyboardAvoidingView: entonces solo se desplaza hasta el campo.
   */
  avoidKeyboard?: boolean;
  /** true (por defecto): ocupa todo el alto disponible; false: se ajusta al contenido (hojas). */
  fill?: boolean;
};

/**
 * ScrollView con el teclado bien resuelto: el hueco inferior sigue la animación del teclado en el
 * hilo de UI (descontando lo que ya hay debajo de la pantalla, como la barra de pestañas) y, al
 * aparecer el teclado o enfocar un campo, desplaza hasta dejarlo visible con un margen.
 * Respeta refreshControl y contentContainerStyle.
 */
export function KeyboardAwareScrollView({
  scrollY,
  avoidKeyboard = true,
  fill = true,
  keyboardShouldPersistTaps = 'handled',
  children,
  ...rest
}: Props) {
  const keyboard = useAnimatedKeyboard();
  const ownOffset = useSharedValue(0);
  const offset = scrollY ?? ownOffset;
  const belowScreen = useSharedValue(0);
  const wrapRef = useRef<ComponentRef<typeof View>>(null);
  const scrollRef = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const padStyle = useAnimatedStyle(() => ({
    paddingBottom: avoidKeyboard ? Math.max(0, keyboard.height.value - belowScreen.value) : 0,
  }));

  const onScroll = useAnimatedScrollHandler((e) => {
    offset.value = e.contentOffset.y;
  });

  const measureBelow = () =>
    wrapRef.current?.measureInWindow((_x: number, y: number, _w: number, h: number) => {
      belowScreen.value = Math.max(0, Dimensions.get('screen').height - (y + h));
    });

  const scrollToFocused = useCallback(() => {
    const scroll = scrollRef.current;
    if (!scroll) return;
    const input = TextInput.State.currentlyFocusedInput?.();
    if (!input || typeof input.measureInWindow !== 'function') {
      // No se puede medir el campo: lo más probable es que esté al final.
      scroll.scrollToEnd({ animated: true });
      return;
    }
    scroll.measureInWindow((_x: number, top: number, _w: number, height: number) => {
      input.measureInWindow((_ix: number, inputTop: number, _iw: number, inputHeight: number) => {
        // Posiciones en pantalla: el ScrollView ya acaba donde empieza el teclado (por el hueco).
        const hiddenBelow = inputTop + inputHeight + FIELD_MARGIN - (top + height);
        const hiddenAbove = top + FIELD_MARGIN - inputTop;
        if (hiddenBelow > 0) scroll.scrollTo({ y: offset.value + hiddenBelow, animated: true });
        else if (hiddenAbove > 0) scroll.scrollTo({ y: Math.max(0, offset.value - hiddenAbove), animated: true });
      });
    });
  }, [offset]);

  const schedule = useCallback(
    (delay: number) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(scrollToFocused, delay);
    },
    [scrollToFocused],
  );

  // Con el teclado ya fuera (animación terminada) el hueco es el definitivo: se desplaza al campo.
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => schedule(60));
    return () => {
      sub.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [schedule]);

  const onFieldFocus = useCallback(() => schedule(150), [schedule]);
  const sizing = fill ? styles.fill : styles.shrink;

  return (
    <FocusScrollContext.Provider value={onFieldFocus}>
      <View ref={wrapRef} style={sizing} onLayout={measureBelow}>
        <Animated.View style={[sizing, padStyle]}>
          <Animated.ScrollView
            ref={scrollRef}
            keyboardShouldPersistTaps={keyboardShouldPersistTaps}
            scrollEventThrottle={16}
            onScroll={onScroll}
            {...rest}>
            {children}
          </Animated.ScrollView>
        </Animated.View>
      </View>
    </FocusScrollContext.Provider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
});
