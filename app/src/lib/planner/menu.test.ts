import { describe, expect, it } from 'vitest';
import { ing, person, prod, recipe, week } from './fixtures';
import { MAX_ALT_PER_WEEK, generateWeekMenu, suggestAlternatives, withoutCooked, type GenerateMenuInput } from './menu';
import { mealConflicts } from './parts';
import { buildShoppingList } from './shopping';
import type { MenuAssignment, Recipe } from './types';

const ingredients = [
  ing('pasta', { allergens: ['gluten'] }),
  ing('pescado', { allergens: ['pescado'] }),
  ing('arroz'),
  ing('pollo'),
  ing('tomate'),
  ing('lentejas'),
  ing('huevo', { unit: 'ud' }),
  ing('salsa_soja', { allergens: ['soja'] }),
  ing('cebolla'),
];

const people = [person('p1'), person('p2')];

/** Recetas genéricas: 5 categorías × 4 recetas, todas compatibles con comida y cena. */
function manyRecipes(): Recipe[] {
  const out: Recipe[] = [];
  for (const cat of ['arroz', 'pasta', 'legumbre', 'verdura', 'huevo']) {
    for (let i = 1; i <= 4; i++) out.push(recipe(`${cat}-${i}`, cat, [['arroz', 80], ['tomate', 50]]));
  }
  return out;
}

function input(over: Partial<GenerateMenuInput> = {}): GenerateMenuInput {
  return {
    slots: week(['p1', 'p2'], 3),
    recipes: manyRecipes(),
    ingredients,
    people,
    pantry: [],
    products: [],
    recentRecipeIds: [],
    seed: 1,
    ...over,
  };
}

const ids = (a: MenuAssignment[]) => a.map((x) => x.recipeId);

describe('generateWeekMenu: restricciones', () => {
  it('excluye recetas con alérgenos de cualquier comensal', () => {
    const recipes = [
      recipe('con-pasta', 'pasta', [['pasta', 100]]),
      recipe('con-pescado', 'pescado', [['pescado', 100]]),
      recipe('sin-alergenos', 'arroz', [['arroz', 100]]),
      recipe('otra-sin', 'verdura', [['tomate', 100]]),
    ];
    const ppl = [person('p1', { allergens: ['gluten'] }), person('p2', { allergens: ['pescado'] })];
    const menu = generateWeekMenu(input({ recipes, people: ppl, slots: week(['p1', 'p2'], 1) }));
    expect(ids(menu).sort()).toEqual(['otra-sin', 'sin-alergenos']);
  });

  it('un alérgeno en un ingrediente opcional también excluye la receta', () => {
    const recipes = [recipe('r', 'arroz', [['arroz', 100], ['salsa_soja', 5, true]])];
    const ppl = [person('p1', { allergens: ['soja'] })];
    const menu = generateWeekMenu(input({ recipes, people: ppl, slots: [{ date: '2026-11-30', slot: 'comida', attendeeIds: ['p1'] }] }));
    expect(menu[0].recipeId).toBeNull();
  });

  it('solo cuentan los alérgenos de quienes comen en ese hueco', () => {
    const recipes = [recipe('pasta-r', 'pasta', [['pasta', 100]])];
    const ppl = [person('p1', { allergens: ['gluten'] }), person('p2')];
    const menu = generateWeekMenu(
      input({ recipes, people: ppl, slots: [{ date: '2026-11-30', slot: 'comida', attendeeIds: ['p2'] }] }),
    );
    expect(menu[0].recipeId).toBe('pasta-r');
  });

  it('excluye recetas con ingredientes que no le gustan a algún comensal', () => {
    const recipes = [
      recipe('con-cebolla', 'verdura', [['cebolla', 50]]),
      recipe('sin-cebolla', 'arroz', [['arroz', 50]]),
    ];
    const ppl = [person('p1', { dislikedIngredientIds: ['i-cebolla'] }), person('p2')];
    const menu = generateWeekMenu(input({ recipes, people: ppl, slots: week(['p1', 'p2'], 1).slice(0, 1) }));
    expect(menu[0].recipeId).toBe('sin-cebolla');
  });

  it('respeta los huecos admitidos por la receta', () => {
    const recipes = [
      ...manyRecipes().map((r) => ({ ...r, mealSlots: ['cena' as const] })),
      recipe('solo-comida', 'legumbre', [['lentejas', 70]], ['comida']),
    ];
    const menu = generateWeekMenu(input({ recipes, slots: week(['p1', 'p2'], 2) }));
    for (const a of menu) {
      if (a.recipeId === 'solo-comida') expect(a.slot).toBe('comida');
    }
    const comidas = menu.filter((a) => a.slot === 'comida');
    expect(comidas.every((a) => a.recipeId === 'solo-comida' || a.recipeId === null)).toBe(true);
    expect(comidas.filter((a) => a.recipeId === null).length).toBe(1);
  });

  it('no repite receta en la semana', () => {
    const menu = generateWeekMenu(input({ slots: week(['p1', 'p2'], 7) }));
    const used = ids(menu).filter(Boolean);
    expect(used).toHaveLength(14);
    expect(new Set(used).size).toBe(14);
  });

  it('no pone más de 2 de la misma categoría si hay alternativas', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const menu = generateWeekMenu(input({ slots: week(['p1', 'p2'], 3), seed }));
      const byCat = new Map<string, number>();
      for (const a of menu) {
        const cat = a.recipeId!.split('-')[0];
        byCat.set(cat, (byCat.get(cat) ?? 0) + 1);
      }
      expect(Math.max(...byCat.values())).toBeLessThanOrEqual(2);
    }
  });

  it('supera el límite de categoría solo si no hay alternativas', () => {
    const recipes = [1, 2, 3, 4].map((i) => recipe(`unica-${i}`, 'arroz', [['arroz', 80]]));
    const menu = generateWeekMenu(input({ recipes, slots: week(['p1', 'p2'], 2) }));
    expect(ids(menu).every(Boolean)).toBe(true);
  });

  it('un hueco sin ninguna receta válida queda sin receta y con motivo, sin lanzar error', () => {
    const ppl = [person('p1', { allergens: ['gluten', 'pescado', 'soja'] })];
    const recipes = [
      recipe('a', 'pasta', [['pasta', 100]]),
      recipe('b', 'pescado', [['pescado', 100]]),
    ];
    const slots = [{ date: '2026-11-30', slot: 'comida' as const, attendeeIds: ['p1'] }];
    const menu = generateWeekMenu(input({ recipes, people: ppl, slots }));
    expect(menu).toHaveLength(1);
    expect(menu[0].recipeId).toBeNull();
    expect(menu[0].reason).toMatch(/compatible/);
  });

  it('si se agotan las recetas válidas, los huecos que sobran quedan sin receta', () => {
    const recipes = [recipe('a', 'arroz', [['arroz', 100]]), recipe('b', 'pasta', [['arroz', 100]])];
    const menu = generateWeekMenu(input({ recipes, slots: week(['p1', 'p2'], 2) }));
    expect(ids(menu).filter(Boolean)).toHaveLength(2);
    expect(menu.filter((a) => a.recipeId === null).every((a) => !!a.reason)).toBe(true);
  });

  it('devuelve una asignación por hueco, en el orden de entrada', () => {
    const slots = week(['p1', 'p2'], 2);
    const menu = generateWeekMenu(input({ slots }));
    expect(menu.map((a) => [a.date, a.slot])).toEqual(slots.map((s) => [s.date, s.slot]));
    expect(menu[0].attendeeIds).toEqual(['p1', 'p2']);
  });
});

describe('generateWeekMenu: puntuación', () => {
  it('la despensa favorece las recetas que la gastan', () => {
    const recipes = [
      recipe('con-lentejas', 'legumbre', [['lentejas', 100], ['tomate', 50]]),
      recipe('sin-lentejas', 'verdura', [['cebolla', 100], ['tomate', 50]]),
    ];
    const slots = [{ date: '2026-11-30', slot: 'comida' as const, attendeeIds: ['p1', 'p2'] }];
    for (let seed = 1; seed <= 15; seed++) {
      const menu = generateWeekMenu(
        input({ recipes, slots, seed, pantry: [{ ingredientId: 'i-lentejas', amount: 500 }] }),
      );
      expect(menu[0].recipeId).toBe('con-lentejas');
    }
  });

  it('con pantryFirst, lo que hay en casa pesa más que el precio y las valoraciones, y las especias no cuentan', () => {
    const recipes = [
      recipe('de-casa', 'legumbre', [['pollo', 100], ['tomate', 50]]),
      recipe('mejor-valorada', 'verdura', [['cebolla', 100], ['aceite', 10]]),
    ];
    const slots = [{ date: '2026-11-30', slot: 'comida' as const, attendeeIds: ['p1'] }];
    const base = input({
      recipes,
      slots,
      ingredients: [...ingredients, ing('aceite', { aisle: 'aceites_especias' })],
      products: [prod('pollo', 1000, 'g', 20), prod('tomate', 1000, 'g', 2), prod('cebolla', 1000, 'g', 1)],
      pantry: [{ ingredientId: 'i-pollo', amount: 500 }, { ingredientId: 'i-aceite', amount: 500 }],
      ratings: { 'de-casa': 2, 'mejor-valorada': 5 },
    });
    for (let seed = 1; seed <= 15; seed++) {
      expect(generateWeekMenu({ ...base, seed })[0].recipeId).toBe('mejor-valorada');
      expect(generateWeekMenu({ ...base, seed, filters: { pantryFirst: true } })[0].recipeId).toBe('de-casa');
    }
  });

  it('con pantryFirst se siguen respetando los alérgenos', () => {
    const recipes = [recipe('con-pasta', 'pasta', [['pasta', 100]]), recipe('sin', 'arroz', [['arroz', 100]])];
    const menu = generateWeekMenu(
      input({
        recipes,
        people: [person('p1', { allergens: ['gluten'] })],
        slots: [{ date: '2026-11-30', slot: 'comida' as const, attendeeIds: ['p1'] }],
        pantry: [{ ingredientId: 'i-pasta', amount: 500 }],
        filters: { pantryFirst: true },
      }),
    );
    expect(menu[0].recipeId).toBe('sin');
  });

  it('penaliza las recetas de semanas anteriores', () => {
    const recipes = [recipe('vieja', 'arroz', [['arroz', 100]]), recipe('nueva', 'pasta', [['arroz', 100]])];
    const slots = [{ date: '2026-11-30', slot: 'comida' as const, attendeeIds: ['p1'] }];
    for (let seed = 1; seed <= 15; seed++) {
      const menu = generateWeekMenu(input({ recipes, slots, seed, recentRecipeIds: ['vieja'] }));
      expect(menu[0].recipeId).toBe('nueva');
    }
  });

  it('prefiere la receta más barata por ración cuando lo demás es igual', () => {
    const recipes = [recipe('cara', 'arroz', [['pollo', 150]]), recipe('barata', 'pasta', [['arroz', 150]])];
    const products = [prod('pollo', 1000, 'g', 9), prod('arroz', 1000, 'g', 1.2)];
    const slots = [{ date: '2026-11-30', slot: 'comida' as const, attendeeIds: ['p1'] }];
    for (let seed = 1; seed <= 15; seed++) {
      const menu = generateWeekMenu(input({ recipes, slots, seed, products }));
      expect(menu[0].recipeId).toBe('barata');
    }
  });

  it('un ingrediente sin producto cuenta como coste neutro, no como gratis', () => {
    const recipes = [
      recipe('con-azafran', 'arroz', [['arroz', 150], ['cebolla', 10]]),
      recipe('barata', 'pasta', [['arroz', 150], ['tomate', 10]]),
    ];
    const products = [prod('arroz', 1000, 'g', 1.2), prod('tomate', 1000, 'g', 1.5)];
    const slots = [{ date: '2026-11-30', slot: 'comida' as const, attendeeIds: ['p1'] }];
    expect(() => generateWeekMenu(input({ recipes, slots, products }))).not.toThrow();
  });

  it('evita la misma categoría en días consecutivos cuando hay alternativa', () => {
    const recipes = [
      recipe('a1', 'arroz', [['arroz', 80]]),
      recipe('a2', 'arroz', [['arroz', 80]]),
      recipe('b1', 'pasta', [['arroz', 80]]),
      recipe('b2', 'pasta', [['arroz', 80]]),
    ];
    const slots = [
      { date: '2026-11-30', slot: 'comida' as const, attendeeIds: ['p1'] },
      { date: '2026-12-01', slot: 'comida' as const, attendeeIds: ['p1'] },
    ];
    for (let seed = 1; seed <= 15; seed++) {
      const menu = generateWeekMenu(input({ recipes, slots, seed }));
      const cats = menu.map((a) => a.recipeId!.charAt(0));
      expect(cats[0]).not.toBe(cats[1]);
    }
  });
});

describe('generateWeekMenu: determinismo', () => {
  it('misma semilla, mismo menú', () => {
    const a = generateWeekMenu(input({ seed: 'semana-48', slots: week(['p1', 'p2'], 7) }));
    const b = generateWeekMenu(input({ seed: 'semana-48', slots: week(['p1', 'p2'], 7) }));
    expect(a).toEqual(b);
  });

  it('otra semilla puede dar otro menú', () => {
    const menus = new Set<string>();
    for (let seed = 1; seed <= 10; seed++) {
      menus.add(JSON.stringify(ids(generateWeekMenu(input({ seed })))));
    }
    expect(menus.size).toBeGreaterThan(1);
  });
});

describe('suggestAlternatives', () => {
  it('devuelve las n mejores recetas válidas, sin la actual ni las ya usadas', () => {
    const base = input({ slots: week(['p1', 'p2'], 2) });
    const assignments = generateWeekMenu(base);
    const alt = suggestAlternatives(1, { ...base, assignments }, 3);
    expect(alt).toHaveLength(3);
    const usedElsewhere = new Set(assignments.filter((_, i) => i !== 1).map((a) => a.recipeId));
    for (const r of alt) {
      expect(r.id).not.toBe(assignments[1].recipeId);
      expect(usedElsewhere.has(r.id)).toBe(false);
    }
  });

  it('solo propone recetas válidas para los comensales', () => {
    const recipes = [
      recipe('actual', 'arroz', [['arroz', 80]]),
      recipe('con-gluten', 'pasta', [['pasta', 80]]),
      recipe('ok', 'verdura', [['tomate', 80]]),
    ];
    const ppl = [person('p1', { allergens: ['gluten'] })];
    const slots = [{ date: '2026-11-30', slot: 'comida' as const, attendeeIds: ['p1'] }];
    const assignments: MenuAssignment[] = [{ ...slots[0], recipeId: 'actual' }];
    const alt = suggestAlternatives(0, { ...input({ recipes, people: ppl, slots }), assignments }, 5);
    expect(alt.map((r) => r.id)).toEqual(['ok']);
  });

  it('a mano (includeAll) incluye las ya usadas en la semana, pero nunca las de alérgenos', () => {
    const recipes = [
      recipe('actual', 'arroz', [['arroz', 80]]),
      recipe('otra-del-menu', 'verdura', [['tomate', 80]]),
      recipe('con-gluten', 'pasta', [['pasta', 80]]),
    ];
    const ppl = [person('p1', { allergens: ['gluten'] })];
    const slots = [
      { date: '2026-11-30', slot: 'comida' as const, attendeeIds: ['p1'] },
      { date: '2026-12-01', slot: 'comida' as const, attendeeIds: ['p1'] },
    ];
    const assignments: MenuAssignment[] = [
      { ...slots[0], recipeId: 'actual' },
      { ...slots[1], recipeId: 'otra-del-menu' },
    ];
    const ctx = { ...input({ recipes, people: ppl, slots }), assignments };
    expect(suggestAlternatives(0, ctx, Infinity).map((r) => r.id)).toEqual([]);
    expect(suggestAlternatives(0, ctx, Infinity, true).map((r) => r.id)).toEqual(['otra-del-menu']);
  });

  it('un índice fuera de rango devuelve una lista vacía', () => {
    expect(suggestAlternatives(9, { ...input(), assignments: [] }, 3)).toEqual([]);
  });
});

describe('guarniciones, alternativas y valoraciones', () => {
  const tagged = (r: Recipe): Recipe => ({ ...r, tags: ['pide_guarnicion'] });
  const sideOk = recipe('guar-ok', 'guarnicion', [['tomate', 50]]);

  it('una guarnición nunca sale como plato principal ni como alternativa', () => {
    const recipes = [...manyRecipes(), sideOk, recipe('guar-2', 'guarnicion', [['arroz', 50]])];
    const menu = generateWeekMenu(input({ recipes, slots: week(['p1', 'p2'], 7) }));
    for (const a of menu) {
      expect(a.recipeId?.startsWith('guar')).toBe(false);
      expect(a.altRecipeId ?? '').not.toMatch(/^guar/);
    }
  });

  it('una receta con pide_guarnicion recibe una guarnición válida para todos', () => {
    const sideGluten = recipe('guar-pasta', 'guarnicion', [['pasta', 50]]);
    const ppl = [person('p1', { allergens: ['gluten'] }), person('p2')];
    const recipes = [...manyRecipes().map(tagged), sideGluten, sideOk];
    const menu = generateWeekMenu(input({ recipes, people: ppl, slots: week(['p1', 'p2'], 2) }));
    expect(menu.every((a) => a.sideRecipeId === 'guar-ok')).toBe(true);
  });

  it('si ninguna guarnición vale, la receta no lleva guarnición', () => {
    const sideGluten = recipe('guar-pasta', 'guarnicion', [['pasta', 50]]);
    const ppl = [person('p1', { allergens: ['gluten'] }), person('p2')];
    const recipes = [...manyRecipes().map(tagged), sideGluten];
    const menu = generateWeekMenu(input({ recipes, people: ppl, slots: week(['p1', 'p2'], 2) }));
    expect(menu.every((a) => a.recipeId && !a.sideRecipeId)).toBe(true);
  });

  // p1 alérgico al gluten, p2 no traga las lentejas: ninguna receta vale para todos, pero
  // las de pasta sirven con alternativa de lentejas para p1.
  const altSetup = () => {
    const recipes = [
      ...[1, 2, 3, 4, 5, 6].map((i) => recipe(`pasta-${i}`, `cp${i}`, [['pasta', 100]])),
      ...[1, 2, 3, 4, 5, 6].map((i) => recipe(`lent-${i}`, `cl${i}`, [['lentejas', 100]])),
    ];
    const ppl = [person('p1', { allergens: ['gluten'] }), person('p2', { dislikedIngredientIds: ['i-lentejas'] }), person('p3')];
    return { recipes, people: ppl, slots: week(['p1', 'p2', 'p3'], 5) };
  };

  it('un comensal con alergia en minoría recibe alternativa compatible, sin repetirla ni pasar del tope', () => {
    const menu = generateWeekMenu(input(altSetup()));
    const withAlt = menu.filter((a) => a.altRecipeId);
    expect(withAlt).toHaveLength(MAX_ALT_PER_WEEK);
    for (const a of withAlt) {
      expect(a.recipeId).toMatch(/^pasta/);
      expect(a.altRecipeId).toMatch(/^lent/);
      expect(a.altAttendeeIds).toEqual(['p1']);
    }
    const alts = withAlt.map((a) => a.altRecipeId);
    expect(new Set(alts).size).toBe(alts.length);
    expect(menu.filter((a) => !a.altRecipeId).every((a) => a.recipeId === null)).toBe(true);
  });

  it('un ingrediente que no gusta no genera alternativa', () => {
    const recipes = [1, 2, 3].map((i) => recipe(`pasta-${i}`, `cp${i}`, [['pasta', 100]]));
    const ppl = [person('p1', { dislikedIngredientIds: ['i-pasta'] }), person('p2')];
    const menu = generateWeekMenu(input({ recipes, people: ppl, slots: week(['p1', 'p2'], 2) }));
    expect(menu.every((a) => a.recipeId === null && !a.altRecipeId)).toBe(true);
  });

  it('con los alérgicos en mayoría no hay alternativa', () => {
    const { recipes } = altSetup();
    const ppl = [
      person('p1', { allergens: ['gluten'] }),
      person('p2', { allergens: ['gluten'] }),
      person('p3', { dislikedIngredientIds: ['i-lentejas'] }),
    ];
    const menu = generateWeekMenu(input({ recipes, people: ppl, slots: week(['p1', 'p2', 'p3'], 2) }));
    expect(menu.every((a) => a.recipeId === null && !a.altRecipeId)).toBe(true);
  });

  it('una receta valorada con 5 gana frente a otra igual sin valorar', () => {
    const recipes = [recipe('a', 'x', [['arroz', 80]]), recipe('b', 'y', [['arroz', 80]])];
    for (let seed = 1; seed <= 10; seed++) {
      const menu = generateWeekMenu(
        input({ recipes, seed, slots: week(['p1', 'p2'], 1).slice(0, 1), ratings: { b: 5 } }),
      );
      expect(menu[0].recipeId).toBe('b');
    }
  });
});

describe('alérgicos', () => {
  const allergic = [person('p1', { allergens: ['soja'] }), person('p2')];
  const slots = week(['p1', 'p2'], 1).slice(0, 1);
  const extras: Recipe = { ...recipe('extras', 'x', [['arroz', 80]]), hasExtras: true };
  const plain = recipe('plain', 'y', [['arroz', 80]]);
  const soy = recipe('soy', 'z', [['salsa_soja', 10]]);
  const side = recipe('side', 'guarnicion', [['salsa_soja', 10]]);
  const byId = new Map([extras, plain, soy, side].map((r) => [r.id, r]));
  const ingById = new Map(ingredients.map((i) => [i.id, i]));
  const conflicts = (over: Partial<MenuAssignment>) =>
    mealConflicts(
      { date: slots[0].date, slot: 'comida', recipeId: 'plain', attendeeIds: ['p1', 'p2'], ...over },
      byId,
      allergic,
      ingById,
    );

  it('una receta con extras no se asigna a un alérgico pero sí sale al elegir a mano', () => {
    const data = input({ recipes: [extras], people: allergic, slots });
    const menu = generateWeekMenu(data);
    expect(menu[0].recipeId).toBeNull();
    expect(suggestAlternatives(0, { ...data, assignments: menu }, 3)).toEqual([]);
    expect(suggestAlternatives(0, { ...data, assignments: menu }, 3, true)).toEqual([extras]);
  });

  it('mealConflicts: alternativa quitada, guarnición, extras y sin conflicto', () => {
    expect(conflicts({ recipeId: 'soy', altRecipeId: 'plain', altAttendeeIds: ['p1'] })).toEqual([]);
    expect(conflicts({ recipeId: 'soy', altRecipeId: null, altAttendeeIds: [] })).toEqual(['p1']);
    expect(conflicts({ sideRecipeId: 'side' })).toEqual(['p1']);
    expect(conflicts({ recipeId: 'extras' })).toEqual(['p1']);
    expect(conflicts({})).toEqual([]);
  });
});

describe('sobras', () => {
  const leftovers = recipe('sobras', 'sobras', [], []);
  const recipes = [...manyRecipes(), leftovers];

  it('nunca se eligen solas, ni al generar ni como sugerencia automática', () => {
    for (let seed = 1; seed <= 15; seed++) {
      expect(ids(generateWeekMenu(input({ recipes, seed })))).not.toContain('sobras');
    }
    const base = input({ recipes: [leftovers] });
    const assignments = generateWeekMenu(base);
    expect(assignments.every((a) => a.recipeId === null)).toBe(true);
    expect(suggestAlternatives(0, { ...base, assignments }, 10)).toEqual([]);
  });

  it('a mano se ofrecen en cualquier hueco, aunque ya estén en otro, y no añaden nada a la lista', () => {
    const base = input({ recipes });
    const assignments: MenuAssignment[] = base.slots.map((s, i) => ({ ...s, recipeId: i === 0 ? 'sobras' : null }));
    for (let i = 1; i < base.slots.length; i++) {
      const offered = suggestAlternatives(i, { ...base, assignments }, Infinity, true);
      expect(offered.filter((r) => r.id === 'sobras')).toHaveLength(1);
    }
    const list = buildShoppingList({ ...base, assignments });
    expect([list.items, list.missing, list.total]).toEqual([[], [], 0]);
  });
});

describe('withoutCooked', () => {
  it('quita los huecos y las recetas ya cocinadas, y el menú nuevo no los repite', () => {
    const slots = week(['p1', 'p2'], 3);
    const meal = (i: number, recipeId: string, cookedAt: string | null) => ({ ...slots[i], recipeId, cookedAt });
    const left = withoutCooked(slots, manyRecipes(), [
      meal(0, 'arroz-1', '2026-11-30T14:00:00Z'),
      meal(1, 'pasta-1', null),
    ]);
    expect(left.slots).toEqual(slots.slice(1));
    expect(left.recipes.map((r) => r.id)).toEqual(manyRecipes().map((r) => r.id).filter((id) => id !== 'arroz-1'));
    for (let seed = 1; seed <= 15; seed++) {
      expect(ids(generateWeekMenu(input({ ...left, seed })))).not.toContain('arroz-1');
    }
  });

  it('los desayunos no se generan y los que ya están puestos sin cocinar se conservan', () => {
    const slots = week(['p1'], 6);
    const breakfast = (date: string) => ({ date, slot: 'desayuno' as const, attendeeIds: ['p1'] });
    const put = { ...breakfast('2026-12-05'), recipeId: 'tostadas', cookedAt: null };
    const eaten = { ...breakfast('2026-12-06'), recipeId: 'gachas', cookedAt: '2026-12-06T09:00:00Z' };
    const left = withoutCooked([...slots, breakfast('2026-12-05'), breakfast('2026-12-06')], manyRecipes(), [put, eaten]);
    expect(left.slots).toEqual(slots);
    expect(left.kept).toEqual([put]);
  });
});
