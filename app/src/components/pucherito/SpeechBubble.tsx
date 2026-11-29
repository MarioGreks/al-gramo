import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { fs } from '@/lib/fontScale';

const INK = '#5A2A1A';
const CREAM = '#FBF6EC';

type Props = {
  /** Texto que se muestra ahora (puede estar a medias mientras se escribe). */
  shown: string;
  /** Texto completo, para lectores de pantalla y para reservar el tamaño final. */
  fullText: string;
  /** Dónde apunta el pico: hacia abajo (Pucherito debajo) o a la izquierda (Pucherito a su izquierda). */
  tail?: 'down' | 'left' | 'none';
  compact?: boolean;
  /** Tocar el bocadillo completa el texto al instante. */
  onPress?: () => void;
};

/** Pico dibujado en SVG: relleno crema que tapa el borde del bocadillo y dos lados con contorno. */
function Tail({ direction }: { direction: 'down' | 'left' }) {
  if (direction === 'down') {
    return (
      <Svg width={28} height={16} viewBox="0 0 28 16" style={styles.tailDown}>
        <Path d="M1 0 L14 13 L27 0 Z" fill={CREAM} />
        <Path d="M1 1 L14 14 L27 1" fill="none" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={16} height={28} viewBox="0 0 16 28" style={styles.tailLeft}>
      <Path d="M16 1 L3 14 L16 27 Z" fill={CREAM} />
      <Path d="M15 1 L2 14 L15 27" fill="none" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}

/** Bocadillo crema con borde marrón, letra grande y pico hacia Pucherito. */
export function SpeechBubble({ shown, fullText, tail = 'down', compact, onPress }: Props) {
  // El resto del texto se escribe en transparente: el bocadillo tiene desde el principio
  // su tamaño final y las líneas no saltan mientras aparecen las letras.
  const rest = fullText.startsWith(shown) ? fullText.slice(shown.length) : '';
  return (
    <View style={[styles.wrap, tail === 'down' && styles.wrapDown, tail === 'left' && styles.wrapLeft]}>
      <Pressable
        accessibilityRole="text"
        accessibilityLabel={fullText}
        accessibilityLiveRegion="polite"
        onPress={onPress}
        style={[styles.bubble, compact && styles.compact]}>
        <Text style={[styles.text, compact && styles.textCompact]}>
          {shown}
          <Text style={styles.hidden}>{rest}</Text>
        </Text>
      </Pressable>
      {tail === 'down' || tail === 'left' ? <Tail direction={tail} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'relative', maxWidth: 440, alignSelf: 'center' },
  wrapDown: { marginBottom: 14 },
  wrapLeft: { marginLeft: 12, alignSelf: 'auto', flexShrink: 1 },
  bubble: {
    backgroundColor: CREAM,
    borderColor: INK,
    borderWidth: 2,
    borderRadius: 22,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  compact: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
  text: { fontSize: fs(20), lineHeight: fs(28), color: '#2B2A26' },
  textCompact: { fontSize: fs(18), lineHeight: fs(25) },
  // Casi transparente (alfa 1/255): con 'transparent' (color 0) Android lo trata como «sin color» y pinta el texto.
  hidden: { color: '#00000001' },
  tailDown: { position: 'absolute', bottom: -13, left: '50%', marginLeft: -14 },
  tailLeft: { position: 'absolute', left: -13, top: '50%', marginTop: -14 },
});
