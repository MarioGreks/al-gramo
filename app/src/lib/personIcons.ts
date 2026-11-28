import type { PersonBadge } from '@/lib/data';

/** Iconos (emojis) que cada persona puede elegir para sí en el hogar. */
export const PERSON_ICONS = [
  '😀', '😎', '🤓', '🥳', '😺', '🐶', '🐻', '🐼',
  '🦊', '🐸', '🐵', '🐰', '🦁', '🐯', '🐨', '🐷',
  '🐧', '🦉', '🐢', '🐙', '🦄', '🌻', '🌈', '⭐',
  '⚽', '🎸', '🎨', '🚀', '🍕', '🍓', '🥑', '🧁',
] as const;

/** Texto para mostrar a una persona en una etiqueta: su icono (si tiene) y su nombre. */
export function badgeLabel(person: PersonBadge | undefined): string {
  if (!person) return 'Persona';
  return person.icon ? `${person.icon} ${person.name}` : person.name;
}
