import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { cosquillas, elegir } from '@/lib/pucherito/frases';

import { Pucherito, type PucheritoMood } from './Pucherito';
import { SpeechBubble } from './SpeechBubble';
import { usePucheritoSpeech } from './usePucheritoSpeech';

type Props = {
  text: string;
  mood?: PucheritoMood;
  size?: number;
  /** column: bocadillo encima de Pucherito. row: Pucherito a la izquierda y el bocadillo a su lado. */
  layout?: 'column' | 'row';
  /** false: el texto sale entero al instante (sin escribirse letra a letra). */
  animate?: boolean;
  compact?: boolean;
  /** Se llama al terminar de hablar. */
  onDone?: () => void;
  /** Se llama al tocar a Pucherito (además de las cosquillas). Si es null, no hace cosquillas. */
  onTickle?: (() => void) | null;
};

/** Pucherito con su bocadillo: escribe el texto, mueve la boca, suena el bip y responde a las cosquillas. */
export function PucheritoTalk({
  text,
  mood = 'idle',
  size = 170,
  layout = 'column',
  animate = true,
  compact,
  onDone,
  onTickle,
}: Props) {
  // Las cosquillas sustituyen un momento al texto actual.
  const [tickle, setTickle] = useState<{ n: number; text: string } | null>(null);
  const said = tickle?.text ?? text;
  const speech = usePucheritoSpeech(said, { animate: animate || tickle !== null, onDone });

  const doTickle = useCallback(() => {
    setTickle((prev) => {
      const n = (prev?.n ?? 0) + 1;
      return { n, text: elegir(cosquillas, n + Date.now()) };
    });
    onTickle?.();
  }, [onTickle]);
  const tickleHandler = onTickle === null ? undefined : doTickle;

  const bubble = (
    <SpeechBubble
      shown={speech.shown}
      fullText={said}
      tail={layout === 'row' ? 'left' : 'down'}
      compact={compact}
      onPress={speech.finish}
    />
  );
  const pucherito = (
    <Pucherito
      size={size}
      mood={tickle ? 'happy' : mood}
      mouthOpen={speech.mouth}
      onPress={tickleHandler}
    />
  );

  if (layout === 'row') {
    return (
      <View style={styles.row}>
        {pucherito}
        <View style={[styles.rowBubble, { minHeight: size }]}>{bubble}</View>
      </View>
    );
  }
  return (
    <View style={styles.column}>
      {/* Hueco fijo: el bocadillo crece hacia arriba y Pucherito no se mueve. */}
      <View style={[styles.bubbleSlot, compact && styles.bubbleSlotCompact]}>{bubble}</View>
      {pucherito}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { alignItems: 'center', gap: 8, alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'stretch' },
  rowBubble: { flex: 1, justifyContent: 'center' },
  bubbleSlot: { minHeight: 150, justifyContent: 'flex-end', alignSelf: 'stretch' },
  bubbleSlotCompact: { minHeight: 96 },
});
