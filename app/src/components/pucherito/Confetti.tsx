import { useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

const COLORS = ['#C8623C', '#3F7D3A', '#F2C94C', '#8EC3E8', '#F08C72'];

/** Pieza de confeti en unidades del viewBox (240 de ancho). */
type Bit = { x: number; y: number; w: number; h: number; delay: number; color: string };

function makeBits(): Bit[] {
  return Array.from({ length: 26 }, (_, k) => ({
    x: 20 + Math.random() * 200,
    y: -10 + Math.random() * 40,
    w: 5 + Math.random() * 4,
    h: 8 + Math.random() * 6,
    delay: Math.random() * 0.4,
    color: COLORS[k % COLORS.length],
  }));
}

function ConfettiBit({ bit, t, k }: { bit: Bit; t: SharedValue<number>; k: number }) {
  const style = useAnimatedStyle(() => {
    // Cae 1,6 s con aceleración, girando, y se desvanece (como en el prototipo).
    const p = Math.min(1, Math.max(0, (t.get() - bit.delay) / 1.6));
    return {
      opacity: t.get() <= bit.delay ? 0 : 1 - p,
      transform: [{ translateY: 190 * p * p * k }, { rotate: `${540 * p}deg` }],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.bit,
        { left: bit.x * k, top: bit.y * k, width: bit.w * k, height: bit.h * k, borderRadius: 1.5 * k, backgroundColor: bit.color },
        style,
      ]}
    />
  );
}

/** Lluvia de confeti (Views, no svg); `t` es el tiempo en segundos desde que empezó (0-2). `k` = píxeles por unidad del viewBox. Se regenera al montarse (usa `key`). */
export function Confetti({ t, k }: { t: SharedValue<number>; k: number }) {
  const [bits] = useState(makeBits);
  return (
    <>
      {bits.map((bit, i) => (
        <ConfettiBit key={i} bit={bit} t={t} k={k} />
      ))}
    </>
  );
}

const styles = StyleSheet.create({ bit: { position: 'absolute', opacity: 0 } });
