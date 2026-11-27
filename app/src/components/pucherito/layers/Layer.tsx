import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { type useAnimatedStyle } from 'react-native-reanimated';
import Svg from 'react-native-svg';

export type LayerStyle = ReturnType<typeof useAnimatedStyle>;

/** Capa móvil: una vista animada a tamaño completo del contenedor. Solo cambia su estilo animado. */
export function Layer({ origin, style, children }: { origin?: string; style?: LayerStyle; children?: ReactNode }) {
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, origin ? { transformOrigin: origin } : null, style]}>
      {children}
    </Animated.View>
  );
}

/** Svg estático de una capa: mismo viewBox que el dibujo completo. */
export function LayerSvg({ children }: { children: ReactNode }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 240 280" style={styles.svg}>
      {children}
    </Svg>
  );
}

const styles = StyleSheet.create({ svg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'visible' } });

export const INK = '#5A2A1A';
export const CREAM = '#FFFDF7';
