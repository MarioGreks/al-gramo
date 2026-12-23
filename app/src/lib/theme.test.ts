import { describe, expect, it, vi } from 'vitest';

import { CATEGORY_OPTIONS, categoryStyle, softColor } from '@/components/menu/categories';
import { Colors, type ThemeColors } from '@/constants/theme';

vi.mock('expo-sqlite/kv-store', () => ({ default: { getItemSync: () => null } }));

type Token = keyof ThemeColors;

/** Fondo → textos que la app pinta encima (WCAG AA: 4,5:1). */
const TEXTS: Partial<Record<Token, Token[]>> = {
  background: ['text', 'textSecondary', 'primary', 'accent'],
  surface: ['text', 'textSecondary', 'primary', 'accent'],
  surfaceMuted: ['text', 'textSecondary', 'primary'],
  primary: ['onPrimary'],
  primarySoft: ['text', 'primary'],
  accent: ['onAccent'],
  accentSoft: ['text', 'textSecondary', 'accent'],
};

/** Colores que informan sin ser texto: bordes, casillas, barras de progreso (3:1). */
const SHAPES: Partial<Record<Token, Token[]>> = {
  background: ['borderStrong', 'primary', 'accent'],
  surface: ['borderStrong', 'primary', 'accent'],
  surfaceMuted: ['primary'],
};

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function luminance(color: number[]): number {
  const [r, g, b] = color.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: number[], b: number[]): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

/** Color #RRGGBBAA pintado sobre un fondo opaco. */
function blend(color: string, background: string): number[] {
  const alpha = parseInt(color.slice(7), 16) / 255;
  const under = rgb(background);
  return rgb(color).map((v, i) => v * alpha + under[i] * (1 - alpha));
}

it('calcula el contraste como WCAG', () => {
  expect(contrast(rgb('#000000'), rgb('#FFFFFF'))).toBeCloseTo(21);
  expect(contrast(rgb('#767676'), rgb('#FFFFFF'))).toBeCloseTo(4.54, 2);
});

describe.each(['light', 'dark'] as const)('contraste en modo %s', (mode) => {
  const theme: ThemeColors = Colors[mode];
  const pairs = (map: typeof TEXTS) =>
    Object.entries(map).flatMap(([bg, list]) => list.map((fg) => [fg, bg as Token] as const));

  it.each(pairs(TEXTS))('texto %s sobre %s: 4,5:1', (fg, bg) => {
    expect(contrast(rgb(theme[fg]), rgb(theme[bg]))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(pairs(SHAPES))('forma %s sobre %s: 3:1', (fg, bg) => {
    expect(contrast(rgb(theme[fg]), rgb(theme[bg]))).toBeGreaterThanOrEqual(3);
  });

  it.each([...CATEGORY_OPTIONS.map(([key]) => key), 'sobras', null])('categoría %s: icono 3:1 y texto 4,5:1', (key) => {
    const { color } = categoryStyle(key);
    for (const bg of [theme.background, theme.surface]) {
      const soft = blend(softColor(color), bg);
      expect(contrast(rgb(color), soft)).toBeGreaterThanOrEqual(3);
      expect(contrast(rgb(theme.text), soft)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
