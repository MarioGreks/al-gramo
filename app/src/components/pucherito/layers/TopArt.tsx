import { memo } from 'react';
import { Circle, Path } from 'react-native-svg';

import { CREAM, INK, LayerSvg } from './Layer';

export const LidArt = memo(function LidArt() {
  return (
    <LayerSvg>
      <Path d="M42 128 Q120 90 198 128 Z" fill="#C8623C" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      <Path d="M60 120 Q100 102 140 102" fill="none" stroke="#E08460" strokeWidth={4} strokeLinecap="round" />
    </LayerSvg>
  );
});

/** Gorro de chef: copa de una sola silueta, sombra, brillo, pliegues y banda. */
export const HatArt = memo(function HatArt() {
  return (
    <LayerSvg>
      <Path
        d="M88 96 C70 94 64 74 78 66 C76 47 97 37 111 45 C117 30 141 29 147 44 C162 37 178 52 168 68 C182 76 172 97 154 96 Z"
        fill={CREAM} stroke={INK} strokeWidth={3} strokeLinejoin="round"
      />
      <Path d="M150 50 C162 47 172 58 166 70 C176 78 170 93 156 94 L140 94 C152 88 158 78 152 70 C158 62 156 54 150 50 Z" fill="#EFE6D4" />
      <Path d="M86 70 C84 58 94 50 104 52" fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
      <Path d="M104 95 C100 84 101 72 108 63" fill="none" stroke="#DCD1BC" strokeWidth={2.5} strokeLinecap="round" />
      <Path d="M122 95 C121 82 122 70 126 58" fill="none" stroke="#DCD1BC" strokeWidth={2.5} strokeLinecap="round" />
      <Path d="M140 95 C142 84 141 74 136 64" fill="none" stroke="#DCD1BC" strokeWidth={2.5} strokeLinecap="round" />
      <Path d="M84 93 Q120 99 156 93 L157 109 Q120 114 83 109 Z" fill={CREAM} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      <Path d="M140 97 L156 95 L156.6 107 L140 109 Z" fill="#EFE6D4" />
      <Path d="M88 101 Q120 106 152 101" fill="none" stroke="#E2D8C5" strokeWidth={2} strokeLinecap="round" />
    </LayerSvg>
  );
});

const DOTS = [
  { cx: 196, cy: 58, r: 5 },
  { cx: 210, cy: 44, r: 6 },
  { cx: 224, cy: 28, r: 7 },
] as const;

/** Un puntito de «pensando» (0, 1 o 2). */
export const DotArt = memo(function DotArt({ i }: { i: 0 | 1 | 2 }) {
  const d = DOTS[i];
  return (
    <LayerSvg>
      <Circle cx={d.cx} cy={d.cy} r={d.r} fill={CREAM} stroke={INK} strokeWidth={2} />
    </LayerSvg>
  );
});
