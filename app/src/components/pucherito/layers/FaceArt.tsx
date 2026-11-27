import { memo } from 'react';
import { ClipPath, Circle, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';

import { CREAM, INK, LayerSvg } from './Layer';

export const EyesArt = memo(function EyesArt() {
  return (
    <LayerSvg>
      <Ellipse cx={98} cy={190} rx={12} ry={14} fill={CREAM} stroke={INK} strokeWidth={2.5} />
      <Ellipse cx={142} cy={190} rx={12} ry={14} fill={CREAM} stroke={INK} strokeWidth={2.5} />
    </LayerSvg>
  );
});

export const PupilsArt = memo(function PupilsArt() {
  return (
    <LayerSvg>
      <Circle cx={99} cy={193} r={7} fill="#2B1A12" />
      <Circle cx={101.5} cy={190} r={2.6} fill="#fff" />
      <Circle cx={97} cy={196} r={1.2} fill="#fff" opacity={0.7} />
      <Circle cx={143} cy={193} r={7} fill="#2B1A12" />
      <Circle cx={145.5} cy={190} r={2.6} fill="#fff" />
      <Circle cx={141} cy={196} r={1.2} fill="#fff" opacity={0.7} />
    </LayerSvg>
  );
});

export const MouthClosedArt = memo(function MouthClosedArt() {
  return (
    <LayerSvg>
      <Path d="M106 211 Q120 223 134 211" fill="none" stroke={INK} strokeWidth={3.5} strokeLinecap="round" />
    </LayerSvg>
  );
});

/** Boca dibujada a máxima apertura (rx 15, ry 12); la capa la encoge con scaleX/scaleY. */
export const MouthOpenArt = memo(function MouthOpenArt() {
  return (
    <LayerSvg>
      <Defs>
        <ClipPath id="mouthClip"><Ellipse cx={120} cy={214} rx={15} ry={12} /></ClipPath>
      </Defs>
      <Ellipse cx={120} cy={214} rx={15} ry={12} fill="#6B2418" stroke={INK} strokeWidth={3} />
      <G clipPath="url(#mouthClip)">
        <Ellipse cx={120} cy={220.6} rx={9} ry={5} fill="#E86F5E" />
        <Rect x={108} y={203} width={24} height={4} rx={2} fill={CREAM} />
      </G>
    </LayerSvg>
  );
});

export const SweatArt = memo(function SweatArt() {
  return (
    <LayerSvg>
      <Path d="M172 172 q-6 9 0 13 q6 -4 0 -13 z" fill="#8EC3E8" stroke="#3C6E91" strokeWidth={2} />
    </LayerSvg>
  );
});
