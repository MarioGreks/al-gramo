import { memo } from 'react';
import { ClipPath, Circle, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';

import { INK, LayerSvg } from './Layer';

const POT = 'M48 140 H192 V204 Q192 250 150 252 H90 Q48 250 48 204 Z';

export const ShadowArt = memo(function ShadowArt() {
  return (
    <LayerSvg>
      <Ellipse cx={120} cy={263} rx={72} ry={9} fill="#2B1A12" opacity={0.1} />
    </LayerSvg>
  );
});

const STEAM = {
  1: 'M58 116 q-9 -10 0 -20 q9 -10 0 -20',
  2: 'M182 116 q9 -10 0 -20 q-9 -10 0 -20',
  3: 'M70 106 q-7 -8 0 -16 q7 -8 0 -16',
} as const;

/** Un penacho de vapor (cada uno en su capa). */
export const SteamArt = memo(function SteamArt({ n }: { n: 1 | 2 | 3 }) {
  return (
    <LayerSvg>
      <Path d={STEAM[n]} fill="none" stroke="#D9CFBE" strokeWidth={5} strokeLinecap="round" />
    </LayerSvg>
  );
});

/** Asas, olla, pañuelo y borde: estático. */
export const PotArt = memo(function PotArt() {
  return (
    <LayerSvg>
      <Defs>
        <ClipPath id="potClip"><Path d={POT} /></ClipPath>
      </Defs>
      {/* Asas */}
      <Rect x={22} y={160} width={34} height={24} rx={12} fill="#A94F2E" stroke={INK} strokeWidth={3} />
      <Rect x={184} y={160} width={34} height={24} rx={12} fill="#A94F2E" stroke={INK} strokeWidth={3} />
      <Rect x={28} y={165} width={12} height={5} rx={2.5} fill="#CF7452" />

      {/* Cuerpo de la olla */}
      <Path d={POT} fill="#C8623C" />
      <G clipPath="url(#potClip)">
        <Path d="M160 136 H200 V260 H128 Q176 246 172 200 Q170 160 160 136 Z" fill="#A94F2E" />
        <Ellipse cx={120} cy={262} rx={80} ry={16} fill="#9A462A" opacity={0.55} />
      </G>
      <Rect x={60} y={164} width={9} height={46} rx={4.5} fill="#E8906C" />
      <Circle cx={64.5} cy={220} r={4} fill="#E8906C" />
      <Path d={POT} fill="none" stroke={INK} strokeWidth={3} strokeLinejoin="round" />

      {/* Pañuelo verde */}
      <Path d="M49 146 H191 V157 Q120 167 49 157 Z" fill="#4E8A3E" stroke="#2C4F24" strokeWidth={2.5} strokeLinejoin="round" />
      <Path d="M60 150 H180" stroke="#6FAA5B" strokeWidth={2.5} strokeLinecap="round" />
      <Path d="M171 159 L163 182 L178 176 Z" fill="#4E8A3E" stroke="#2C4F24" strokeWidth={2.5} strokeLinejoin="round" />
      <Path d="M180 159 L189 180 L175 177 Z" fill="#3F7D3A" stroke="#2C4F24" strokeWidth={2.5} strokeLinejoin="round" />
      <Circle cx={176} cy={160} r={6.5} fill="#5E9E4A" stroke="#2C4F24" strokeWidth={2.5} />

      {/* Borde */}
      <Rect x={38} y={125} width={164} height={21} rx={10.5} fill="#B5543A" stroke={INK} strokeWidth={3} />
      <Rect x={50} y={129} width={118} height={4.5} rx={2.25} fill="#D97A58" />
    </LayerSvg>
  );
});

export const CheeksArt = memo(function CheeksArt() {
  return (
    <LayerSvg>
      <Ellipse cx={82} cy={210} rx={11} ry={6.5} fill="#F08C72" opacity={0.6} />
      <Ellipse cx={158} cy={210} rx={11} ry={6.5} fill="#F08C72" opacity={0.6} />
    </LayerSvg>
  );
});

export const BrowArt = memo(function BrowArt({ side }: { side: 'L' | 'R' }) {
  return (
    <LayerSvg>
      <Path
        d={side === 'L' ? 'M86 172 q12 -7 24 -1' : 'M130 171 q12 -6 24 1'}
        fill="none" stroke={INK} strokeWidth={3.5} strokeLinecap="round"
      />
    </LayerSvg>
  );
});
