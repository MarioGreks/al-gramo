/**
 * Tema de Al Gramo: paleta cálida (crema, verde hoja y terracota), modo claro y oscuro,
 * espaciado, radios y tipografía grande pensada para que se lea bien.
 */

import { fs, fsm } from '@/lib/fontScale';

export const Colors = {
  light: {
    background: '#FBF6EC', // crema
    surface: '#FFFFFF',
    surfaceMuted: '#F3EBDB',
    border: '#E7DCC6',
    text: '#2B2A26',
    textSecondary: '#6B665A',
    primary: '#3F7D3A', // verde hoja
    onPrimary: '#FFFFFF',
    primarySoft: '#DDEBD6',
    accent: '#C8623C', // terracota
    onAccent: '#FFFFFF',
    accentSoft: '#F6DDD1',
  },
  dark: {
    background: '#1B1A17',
    surface: '#26241F',
    surfaceMuted: '#302D26',
    border: '#3E3A30',
    text: '#F5EFE2',
    textSecondary: '#B5AE9E',
    primary: '#7FBF76',
    onPrimary: '#12220F',
    primarySoft: '#2A3B27',
    accent: '#E58A62',
    onAccent: '#2E1409',
    accentSoft: '#44281C',
  },
} as const;

export type ThemeColors = { [K in keyof typeof Colors.light]: string };
export type ThemeName = keyof typeof Colors;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

/** Escala compacta para filas y tarjetas densas (más contenido por pantalla). */
export const Compact = {
  gap: 6, // separación entre filas o tarjetas
  pad: 12, // relleno interior de una tarjeta
  rowV: 6, // relleno vertical de una fila
  row: fsm(56), // altura de fila de una línea (crece moderadamente con la letra)
} as const;

export const Radius = {
  sm: 8,
  md: 16,
  lg: 24,
  pill: 999,
} as const;

/** Tamaños grandes: el cuerpo de texto parte de 18 y escala con el ajuste «Tamaño de la letra». */
export const FontSize = {
  body: fs(18),
  bodyLarge: fs(20),
  label: fs(16),
  title: fs(28),
  display: fs(34),
} as const;

export const FontWeight = {
  regular: '400',
  semibold: '600',
  bold: '700',
} as const;

/** Altura mínima de los elementos tocables (accesibilidad). */
export const TouchTarget = fsm(56);
