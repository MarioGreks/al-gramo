import { useEffect } from 'react';
import {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { linear } from './anim';

/** Un parpadeo: cierra en 60 ms, aguanta 40 y abre en 80. */
const blinkOnce = () =>
  withSequence(withTiming(1, { duration: 60 }), withDelay(40, withTiming(0, { duration: 80 })));

/** Secuencia larga de parpadeos aleatorios (cada 2,5-5,5 s, a veces doble) que se repite sin timers JS. */
function blinkSequence() {
  const items = [withDelay(1800, blinkOnce())];
  for (let i = 0; i < 24; i++) {
    items.push(withDelay(2500 + Math.random() * 3000, blinkOnce()));
    if (Math.random() < 0.25) items.push(withDelay(80, blinkOnce()));
  }
  return withRepeat(withSequence(...items), -1, false);
}

/** Un penacho de vapor: sube y se desvanece en bucle (2,6 s), con retraso inicial. */
function useSteam(delayMs: number, reduced: boolean, k: number) {
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduced) {
      t.set(0.25);
      return;
    }
    t.set(0);
    t.set(withDelay(delayMs, withRepeat(withTiming(1, { duration: 2600, easing: linear }), -1, false)));
    return () => cancelAnimation(t);
  }, [t, delayMs, reduced]);
  return useAnimatedStyle(() => {
    const v = t.get();
    return {
      opacity: interpolate(v, [0, 0.25, 1], [0, 0.75, 0]),
      transform: [{ translateY: interpolate(v, [0, 1], [6, -26]) * k }],
    };
  });
}

/**
 * Animaciones continuas de Pucherito como estilos animados por capa: respiración, parpadeo,
 * vapor y boca (la boca sigue a `mouth`, de 0 a 1). `k` = píxeles por unidad del viewBox.
 */
export function useIdleParts(mouth: SharedValue<number>, reduced: boolean, k: number) {
  const breathe = useSharedValue(0);
  const blink = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      breathe.set(0);
      return;
    }
    breathe.set(withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.ease) }), -1, true));
    return () => cancelAnimation(breathe);
  }, [breathe, reduced]);

  useEffect(() => {
    if (reduced) {
      blink.set(0);
      return;
    }
    blink.set(blinkSequence());
    return () => cancelAnimation(blink);
  }, [blink, reduced]);

  const body = useAnimatedStyle(() => {
    const b = breathe.get();
    return { transform: [{ scaleX: 1 + 0.012 * b }, { scaleY: 1 + 0.025 * b }] };
  });
  const eyes = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 - 0.92 * blink.get() }] }));

  const steam1 = useSteam(0, reduced, k);
  const steam2 = useSteam(900, reduced, k);
  const steam3 = useSteam(1700, reduced, k);

  // Boca: cerrada (sonrisa) por debajo de 0,05; abierta (dibujada al máximo) por encima, encogida con scale.
  const mouthClosed = useAnimatedStyle(() => ({ opacity: mouth.get() <= 0.05 ? 1 : 0 }));
  const mouthOpen = useAnimatedStyle(() => {
    const m = mouth.get();
    return {
      opacity: m <= 0.05 ? 0 : 1,
      transform: [{ scaleX: 0.733 + 0.267 * m }, { scaleY: 0.25 + 0.75 * m }],
    };
  });

  return { styles: { body, eyes, steam1, steam2, steam3, mouthClosed, mouthOpen }, blink };
}
