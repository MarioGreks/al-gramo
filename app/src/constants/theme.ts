/**
 * Tema de Al Gramo: paleta cálida (crema, verde y terracota), modo claro y oscuro,
 * espaciado, radios y tipografía grande pensada para que se lea bien.
 */

import { fs, fsm } from '@/lib/fontScale';

/**
 * De `primary` claro salen el acento, el complementario y el contraste (docs/PALETA-COLOR.md).
 * Al cambiar un color, `theme.test.ts` comprueba el contraste de las parejas que usa la app.
 */
export const Colors = {
  light: {
    background: '#FBF6EC', // crema
    surface: '#FFFFFF',
    surfaceMuted: '#F3EBDB',
    border: '#E7DCC6', // solo adorno: no llega a 3:1
    borderStrong: '#857F70', // límite de campos, opciones sin marcar e interruptor apagado
    text: '#0E2B1E', // contraste de la fórmula
    textSecondary: '#575A50',
    primary: '#24704F', // verde, color base
    onPrimary: '#FFFFFF',
    primarySoft: '#D8EBE1',
    accent: '#994D31', // terracota, acento de la fórmula al 60 % de brillo
    onAccent: '#FFFFFF',
    accentSoft: '#F8E3D9',
  },
  dark: {
    background: '#1B1A17',
    surface: '#26241F',
    surfaceMuted: '#302D26',
    border: '#3E3A30',
    borderStrong: '#8F8776',
    text: '#F5EFE2',
    textSecondary: '#B5AE9E',
    primary: '#7CC7A3',
    onPrimary: '#0E2B1E',
    primarySoft: '#23402F',
    accent: '#E58A62',
    onAccent: '#2E1409',
    accentSoft: '#44281C',
  },
} as const;

/** Velo detrás de hojas y diálogos, igual en los dos modos. */
export const Backdrop = 'rgba(0,0,0,0.45)';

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
