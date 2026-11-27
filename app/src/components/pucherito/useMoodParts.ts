import { useEffect } from 'react';
import {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { linear, to } from './anim';

export type PucheritoMood = 'idle' | 'happy' | 'thinking' | 'celebrate' | 'worried';

/** Desfase de cada punto de «pensando» respecto al primero, en segundos. */
const DOT_DELAY = [0, 0.2, 0.4];

const NEUTRAL = { px: 0, py: 0, bly: 0, blr: 0, bry: 0, brr: 0, sweat: 0, think: 0 };
const POSES: Partial<Record<PucheritoMood, typeof NEUTRAL>> = {
  thinking: { px: 5, py: -5, bly: -4, blr: -6, bry: -6, brr: 8, sweat: 0, think: 1 },
  worried: { px: 0, py: 2, bly: -2, blr: 16, bry: -2, brr: -16, sweat: 1, think: 0 },
};

/**
 * Animaciones por estado de ánimo, como en el prototipo: contento (salto con squash y tapa que bota),
 * pensando (pupilas arriba y puntitos), celebrando (gorro que gira y confeti) y preocupado (cejas tristes y gota).
 * `playKey` permite repetir el mismo estado (cosquillas). `k` = píxeles por unidad del viewBox.
 * Devuelve estilos animados por capa y `confetti`, el tiempo (s) del confeti.
 */
export function useMoodParts(mood: PucheritoMood, playKey: number, reduced: boolean, blink: SharedValue<number>, k: number) {
  const rigY = useSharedValue(0);
  const rigSX = useSharedValue(1);
  const rigSY = useSharedValue(1);
  const rigRot = useSharedValue(0);
  const lidY = useSharedValue(0);
  const lidRot = useSharedValue(0);
  const hatY = useSharedValue(0);
  const hatRot = useSharedValue(0);
  const pupX = useSharedValue(0);
  const pupY = useSharedValue(0);
  const browLY = useSharedValue(0);
  const browLR = useSharedValue(0);
  const browRY = useSharedValue(0);
  const browRR = useSharedValue(0);
  const sweatO = useSharedValue(0);
  const drip = useSharedValue(0);
  const thinkO = useSharedValue(0);
  const dots = useSharedValue(0);
  const confetti = useSharedValue(0);

  useEffect(() => {
    const loops = [rigY, rigSX, rigSY, rigRot, lidY, lidRot, hatY, hatRot, drip, dots, confetti];
    // Quita lo que quede de un estado anterior.
    loops.forEach(cancelAnimation);
    rigY.set(0); rigSX.set(1); rigSY.set(1); rigRot.set(0);
    lidY.set(0); lidRot.set(0); hatY.set(0); hatRot.set(0);
    drip.set(0); dots.set(0); confetti.set(0);

    // Poses fijas del estado (con suavizado, o de golpe si hay que reducir movimiento).
    const ms = reduced ? 0 : 250;
    const p = POSES[mood] ?? NEUTRAL;
    pupX.set(to(p.px, ms)); pupY.set(to(p.py, ms));
    browLY.set(to(p.bly, ms)); browLR.set(to(p.blr, ms));
    browRY.set(to(p.bry, ms)); browRR.set(to(p.brr, ms));
    sweatO.set(to(p.sweat, ms)); thinkO.set(to(p.think, ms));

    if (!reduced) {
      const out = Easing.out(Easing.quad);
      if (mood === 'happy') {
        // Salto con squash (0,7 s, dos veces) y tapa que bota (0,35 s, cuatro veces).
        rigSX.set(withRepeat(withSequence(to(1.06, 105, out), to(0.97, 210, out), to(1.04, 210), to(1, 175)), 2, false));
        rigSY.set(withRepeat(withSequence(to(0.92, 105, out), to(1.04, 210, out), to(0.95, 210), to(1, 175)), 2, false));
        rigY.set(withRepeat(withSequence(to(0, 105), to(-22, 210, out), to(0, 210), to(0, 175)), 2, false));
        lidY.set(withRepeat(withSequence(to(-9, 175), to(0, 175)), 4, false));
        lidRot.set(withRepeat(withSequence(to(-4, 175), to(0, 175)), 4, false));
      } else if (mood === 'celebrate') {
        // Gorro que gira (0,9 s, dos veces), cuerpo que se menea y confeti.
        rigRot.set(withRepeat(withSequence(to(-3, 112), to(3, 225), to(0, 113)), 4, false));
        hatY.set(withRepeat(withSequence(to(-18, 270), to(-22, 270), to(0, 360)), 2, false));
        hatRot.set(withRepeat(withSequence(to(-14, 270), to(12, 270), to(0, 360)), 2, false));
        confetti.set(withTiming(2, { duration: 2000, easing: linear }));
      } else if (mood === 'thinking') {
        dots.set(withRepeat(withTiming(1.2, { duration: 1200, easing: linear }), -1, false));
      } else if (mood === 'worried') {
        drip.set(withRepeat(withTiming(1, { duration: 1600, easing: Easing.in(Easing.quad) }), -1, false));
      }
    }
    return () => loops.forEach(cancelAnimation);
  }, [mood, playKey, reduced, rigY, rigSX, rigSY, rigRot, lidY, lidRot, hatY, hatRot, pupX, pupY, browLY, browLR, browRY, browRR, sweatO, drip, thinkO, dots, confetti]);

  const dot = (i: number) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks -- se llama siempre 3 veces, en el mismo orden
    useAnimatedStyle(() => {
      const ph = (((dots.get() - DOT_DELAY[i]) % 1.2) + 1.2) % 1.2;
      return { transform: [{ translateY: interpolate(ph / 1.2, [0, 0.5, 1], [0, -4, 0]) * k }] };
    });

  const styles = {
    rig: useAnimatedStyle(() => ({
      transform: [{ translateY: rigY.get() * k }, { rotate: `${rigRot.get()}deg` }, { scaleX: rigSX.get() }, { scaleY: rigSY.get() }],
    })),
    lid: useAnimatedStyle(() => ({ transform: [{ translateY: lidY.get() * k }, { rotate: `${lidRot.get()}deg` }] })),
    hat: useAnimatedStyle(() => ({ transform: [{ translateY: hatY.get() * k }, { rotate: `${hatRot.get()}deg` }] })),
    pupils: useAnimatedStyle(() => ({
      transform: [{ translateX: pupX.get() * k }, { translateY: pupY.get() * k }, { scaleY: 1 - 0.92 * blink.get() }],
    })),
    browL: useAnimatedStyle(() => ({ transform: [{ translateY: browLY.get() * k }, { rotate: `${browLR.get()}deg` }] })),
    browR: useAnimatedStyle(() => ({ transform: [{ translateY: browRY.get() * k }, { rotate: `${browRR.get()}deg` }] })),
    sweat: useAnimatedStyle(() => {
      const d = drip.get();
      return {
        opacity: sweatO.get() * (d < 0.8 ? 1 : interpolate(d, [0.8, 1], [1, 0])),
        transform: [{ translateY: 14 * d * k }],
      };
    }),
    think: useAnimatedStyle(() => ({ opacity: thinkO.get() })),
    dot1: dot(0),
    dot2: dot(1),
    dot3: dot(2),
  };
  return { styles, confetti };
}
