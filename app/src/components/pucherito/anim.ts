import { Easing, withTiming } from 'react-native-reanimated';

/** Tramo de animación suave hacia un valor. */
export function to(value: number, ms: number, easing: (t: number) => number = Easing.inOut(Easing.quad)) {
  return withTiming(value, { duration: ms, easing });
}

export const linear = Easing.linear;

/** Medidas del dibujo (viewBox 0 0 240 280). */
export const VIEW_W = 240;
export const VIEW_H = 280;

/** transformOrigin en porcentajes del viewBox para un punto (x, y) del dibujo. */
export function origin(x: number, y: number) {
  return `${(x / VIEW_W) * 100}% ${(y / VIEW_H) * 100}%`;
}

/** Pivote de Pucherito en el suelo (mismo origen que el prototipo). */
export const FLOOR = origin(120, 262);
