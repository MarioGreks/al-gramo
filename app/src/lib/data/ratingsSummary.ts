export type RatingSummary = { average: number; count: number; mine: number | null };

/** Resume las filas de valoración por receta: media de quienes han votado y el voto propio. */
export function summarize(
  rows: { recipe_id: string; user_id: string; stars: number }[],
  myUserId: string | null,
): Map<string, RatingSummary> {
  const acc = new Map<string, { sum: number; count: number; mine: number | null }>();
  for (const r of rows) {
    const e = acc.get(r.recipe_id) ?? { sum: 0, count: 0, mine: null };
    e.sum += r.stars;
    e.count += 1;
    if (myUserId && r.user_id === myUserId) e.mine = r.stars;
    acc.set(r.recipe_id, e);
  }
  return new Map([...acc].map(([id, e]) => [id, { average: e.sum / e.count, count: e.count, mine: e.mine }]));
}
