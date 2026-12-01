import { describe, expect, it } from 'vitest';

import { summarize } from './ratingsSummary';

describe('summarize', () => {
  it('media solo de quienes votan, nº de votos y voto propio', () => {
    const m = summarize(
      [
        { recipe_id: 'a', user_id: 'u1', stars: 5 },
        { recipe_id: 'a', user_id: 'u2', stars: 2 },
        { recipe_id: 'b', user_id: 'u2', stars: 4 },
      ],
      'u1',
    );
    expect(m.get('a')).toEqual({ average: 3.5, count: 2, mine: 5 });
    expect(m.get('b')).toEqual({ average: 4, count: 1, mine: null });
    expect(m.has('c')).toBe(false);
  });
});
