/** Los 14 alérgenos de la UE (slugs del esquema) con su etiqueta en español. */
export const ALLERGENS: { slug: string; label: string }[] = [
  { slug: 'gluten', label: 'Gluten' },
  { slug: 'crustaceos', label: 'Crustáceos' },
  { slug: 'huevo', label: 'Huevo' },
  { slug: 'pescado', label: 'Pescado' },
  { slug: 'cacahuete', label: 'Cacahuete' },
  { slug: 'soja', label: 'Soja' },
  { slug: 'lactosa', label: 'Lactosa' },
  { slug: 'frutos_secos', label: 'Frutos secos' },
  { slug: 'apio', label: 'Apio' },
  { slug: 'mostaza', label: 'Mostaza' },
  { slug: 'sesamo', label: 'Sésamo' },
  { slug: 'sulfitos', label: 'Sulfitos' },
  { slug: 'altramuces', label: 'Altramuces' },
  { slug: 'moluscos', label: 'Moluscos' },
];

export const PORTIONS: { value: number; label: string }[] = [
  { value: 0.75, label: 'Pequeña' },
  { value: 1, label: 'Normal' },
  { value: 1.3, label: 'Grande' },
];

export function portionLabel(factor: number): string {
  const p = PORTIONS.find((x) => Math.abs(x.value - factor) < 0.01);
  return p ? p.label : 'Normal';
}
