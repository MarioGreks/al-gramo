import { memo, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useReducedMotion, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { Confetti } from './Confetti';
import { FLOOR, origin, VIEW_H, VIEW_W } from './anim';
import { BrowArt, CheeksArt, PotArt, ShadowArt, SteamArt } from './layers/BodyArt';
import { EyesArt, MouthClosedArt, MouthOpenArt, PupilsArt, SweatArt } from './layers/FaceArt';
import { Layer } from './layers/Layer';
import { DotArt, HatArt, LidArt } from './layers/TopArt';
import { useIdleParts } from './useIdleParts';
import { useMoodParts, type PucheritoMood } from './useMoodParts';

export type { PucheritoMood };

type Props = {
  /** Ancho en píxeles. */
  size?: number;
  mood?: PucheritoMood;
  /** Apertura de la boca de 0 (cerrada) a 1 (muy abierta); número o SharedValue. */
  mouthOpen?: number | SharedValue<number>;
  /** Al tocarlo se pone contento (cosquillas); quien lo use puede añadir una frase. */
  onPress?: () => void;
};

function isShared(v: number | SharedValue<number>): v is SharedValue<number> {
  return typeof v === 'object';
}

/** Pucherito animado: respira, parpadea, echa vapor y cambia según su estado de ánimo. */
function PucheritoBase({ size = 220, mood = 'idle', mouthOpen = 0, onPress }: Props) {
  const reduced = useReducedMotion();
  const ownMouth = useSharedValue(0);
  const mouth = isShared(mouthOpen) ? mouthOpen : ownMouth;
  const numeric = isShared(mouthOpen) ? 0 : mouthOpen;
  useEffect(() => {
    ownMouth.set(numeric);
  }, [ownMouth, numeric]);

  // Cosquillas: un toque lo pone contento aunque su estado sea otro.
  const [tickle, setTickle] = useState(0);
  const activeMood: PucheritoMood = tickle > 0 && mood === 'idle' ? 'happy' : mood;
  const k = size / VIEW_W;
  const { styles: idle, blink } = useIdleParts(mouth, reduced, k);
  const { styles: mood_, confetti } = useMoodParts(activeMood, tickle, reduced, blink, k);

  const svg = (
    <View
      style={{ width: size, height: (size * VIEW_H) / VIEW_W, overflow: 'visible' }}
      accessibilityLabel="Pucherito, una olla de barro con gorro de chef">
      <Layer><ShadowArt /></Layer>
      <Layer origin={FLOOR} style={mood_.rig}>
        <Layer style={idle.steam1}><SteamArt n={1} /></Layer>
        <Layer style={idle.steam2}><SteamArt n={2} /></Layer>
        <Layer style={idle.steam3}><SteamArt n={3} /></Layer>
        <Layer origin={FLOOR} style={idle.body}>
          <PotArt />
          <CheeksArt />
          <Layer origin={origin(98, 171)} style={mood_.browL}><BrowArt side="L" /></Layer>
          <Layer origin={origin(142, 171)} style={mood_.browR}><BrowArt side="R" /></Layer>
          <Layer origin={origin(120, 190)} style={idle.eyes}><EyesArt /></Layer>
          <Layer origin={origin(120, 190)} style={mood_.pupils}><PupilsArt /></Layer>
          <Layer style={idle.mouthClosed}><MouthClosedArt /></Layer>
          <Layer origin={origin(120, 214)} style={idle.mouthOpen}><MouthOpenArt /></Layer>
          <Layer style={mood_.sweat}><SweatArt /></Layer>
        </Layer>
        <Layer origin={origin(120, 128)} style={mood_.lid}><LidArt /></Layer>
        <Layer origin={origin(120, 100)} style={mood_.hat}><HatArt /></Layer>
        <Layer style={mood_.think}>
          <Layer style={mood_.dot1}><DotArt i={0} /></Layer>
          <Layer style={mood_.dot2}><DotArt i={1} /></Layer>
          <Layer style={mood_.dot3}><DotArt i={2} /></Layer>
        </Layer>
      </Layer>
      {activeMood === 'celebrate' && !reduced ? <Confetti key={tickle} t={confetti} k={k} /> : null}
    </View>
  );
  if (!onPress) return svg;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Pucherito"
      accessibilityHint="Tócalo para hacerle cosquillas"
      onPress={() => {
        setTickle((n) => n + 1);
        onPress();
      }}>
      {svg}
    </Pressable>
  );
}

/** Memoizado: el bocadillo cambia en cada letra, pero Pucherito solo se redibuja si cambian sus props. */
export const Pucherito = memo(PucheritoBase);
