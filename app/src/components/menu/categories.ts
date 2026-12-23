import type { Ionicons } from '@expo/vector-icons';

type IconName = keyof typeof Ionicons.glyphMap;

export type CategoryStyle = { label: string; icon: IconName; color: string };

/** Colores solo para el icono: 3:1 sobre su velo en claro y oscuro (theme.test.ts). Para texto, `theme.text`. */
const CATEGORIES: Record<string, CategoryStyle> = {
  desayuno: { label: 'Desayuno', icon: 'partly-sunny', color: '#B16F26' },
  legumbre: { label: 'Legumbres', icon: 'nutrition', color: '#A3770A' },
  arroz: { label: 'Arroz', icon: 'sunny', color: '#9F7811' },
  pasta: { label: 'Pasta', icon: 'pizza', color: '#B36E25' },
  carne: { label: 'Carne', icon: 'flame', color: '#D84E41' },
  pescado: { label: 'Pescado', icon: 'fish', color: '#3185B8' },
  huevo: { label: 'Huevos', icon: 'egg', color: '#A07822' },
  verdura: { label: 'Verdura', icon: 'leaf', color: '#478E42' },
  sopa_crema: { label: 'Sopa o crema', icon: 'cafe', color: '#BE673D' },
  capricho: { label: 'Capricho', icon: 'fast-food', color: '#CC508D' },
  ensalada: { label: 'Ensalada', icon: 'leaf-outline', color: '#468D4B' },
};

/** «Sobras» no es elegible al crear una receta, por eso va aparte. */
const LEFTOVERS: CategoryStyle = { label: 'Sin cocinar', icon: 'refresh', color: '#857E70' };

/** Categorías elegibles al crear una receta: [clave, nombre]. */
export const CATEGORY_OPTIONS = Object.entries(CATEGORIES).map(([key, c]) => [key, c.label] as const);

const FALLBACK: CategoryStyle = { label: 'Plato', icon: 'restaurant', color: '#857E70' };

/** Icono, color y nombre de una categoría de receta. */
export function categoryStyle(category: string | null): CategoryStyle {
  if (category === 'sobras') return LEFTOVERS;
  return (category && CATEGORIES[category]) || FALLBACK;
}

/** Fondo suave del color de la categoría (funciona en claro y oscuro). */
export function softColor(color: string): string {
  return `${color}26`;
}

/** Iniciales de un nombre (máximo dos letras). */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const letters = parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[1][0];
  return letters.toUpperCase();
}

const DAY_NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** "Lunes 1" a partir de un Date. */
export function dayLabel(date: Date): string {
  const name = DAY_NAMES[date.getDay()];
  return `${name[0].toUpperCase()}${name.slice(1)} ${date.getDate()}`;
}
