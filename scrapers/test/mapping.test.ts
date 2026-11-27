import { describe, expect, it } from 'vitest';
import overrides from '../src/mapping/overrides.json' with { type: 'json' };
import { matchIngredient } from '../src/mapping/index.js';
import { MAPPING_RULES } from '../src/mapping/rules.js';
import { loadRecipeIngredientUsage, loadSeedIngredients, loadValidSlugs } from '../src/mapping/seed.js';
import { matchesAny, normalizeText } from '../src/mapping/text.js';
import { findFixture, fixtureProducts } from './helpers.js';

const validSlugs = loadValidSlugs();

describe('slugs válidos', () => {
  it('se leen los ingredientes de la semilla', () => {
    expect(validSlugs.size).toBeGreaterThan(150);
    expect(validSlugs.has('lentejas_secas')).toBe(true);
    expect(validSlugs.has('garbanzos_cocidos')).toBe(true);
    expect(loadSeedIngredients().find((i) => i.slug === 'huevo')?.unit).toBe('ud');
  });

  it('ninguna regla usa un slug inexistente', () => {
    const unknown = [...new Set(MAPPING_RULES.map((r) => r.slug))].filter((s) => !validSlugs.has(s));
    expect(unknown).toEqual([]);
  });

  it('ningún override apunta a un slug inexistente', () => {
    const unknown = Object.values(overrides as Record<string, string | null>).filter(
      (s): s is string => s !== null && !validSlugs.has(s),
    );
    expect(unknown).toEqual([]);
  });

  it('las recetas solo usan slugs del catálogo', () => {
    const usage = loadRecipeIngredientUsage();
    expect(usage.size).toBeGreaterThan(50);
    expect([...usage.keys()].filter((s) => !validSlugs.has(s))).toEqual([]);
  });
});

describe('texto', () => {
  it('quita tildes, mayúsculas y signos', () => {
    expect(normalizeText('Aceite de Oliva 0,4º  Hacendado')).toBe('aceite de oliva 0 4 hacendado');
    expect(normalizeText('Piñones')).toBe('pinones');
  });
  it('admite plurales, prefijos y frases', () => {
    expect(matchesAny('lentejas pardinas', 'lenteja')).toBe(true);
    expect(matchesAny('lentejas cocidas', 'cocid*')).toBe(true);
    expect(matchesAny('leche sin lactosa', 'sin lactosa')).toBe(true);
    expect(matchesAny('cebolleta fresca', 'cebolla')).toBe(false);
    expect(matchesAny('tomate frito', 'verde|frito')).toBe(true);
  });
});

const product = (name: string, categoryPath = '') => ({ externalId: 'x-' + name, name, categoryPath });

describe('matchIngredient', () => {
  it('aplica la regla más específica primero', () => {
    expect(matchIngredient(product('Tomate triturado Hacendado', 'Conservas, caldos y cremas > Tomate'))).toBe('tomate_triturado');
    expect(matchIngredient(product('Tomate frito Hacendado', 'Conservas, caldos y cremas > Tomate'))).toBe('tomate_frito');
    expect(matchIngredient(product('Tomate pera', 'Fruta y verdura > Verdura > Tomate'))).toBe('tomate');
    expect(matchIngredient(product('Tomate cherry', 'Fruta y verdura > Verdura > Tomate'))).toBe('tomate_cherry');
  });
  it('distingue legumbre seca de cocida por nombre y por categoría', () => {
    expect(matchIngredient(product('Lentejas pardinas Hacendado', 'Arroz, legumbres y pasta > Legumbres'))).toBe('lentejas_secas');
    expect(matchIngredient(product('Lentejas cocidas Hacendado', 'Conservas, caldos y cremas > Legumbres cocidas'))).toBe('lentejas_cocidas');
    expect(matchIngredient(product('Garbanzo cocido Hacendado', 'Conservas, caldos y cremas > Legumbres cocidas'))).toBe('garbanzos_cocidos');
  });
  it('excluye productos elaborados', () => {
    expect(matchIngredient(product('Hummus de garbanzos', 'Conservas, caldos y cremas'))).toBeNull();
    expect(matchIngredient(product('Pizza con tomate y mozzarella', 'Pizzas y platos preparados'))).toBeNull();
  });
  it('los overrides mandan sobre las reglas', () => {
    const p = product('Lentejas pardinas Hacendado', 'Arroz, legumbres y pasta');
    expect(matchIngredient(p, MAPPING_RULES, { [p.externalId]: 'garbanzos_secos' })).toBe('garbanzos_secos');
    expect(matchIngredient(p, MAPPING_RULES, { [p.externalId]: null })).toBeNull();
  });
});

describe('mapeo con respuestas reales', () => {
  const map = (prefix: string) => {
    const f = findFixture(prefix);
    return matchIngredient({ externalId: f.product.id, name: f.product.display_name, categoryPath: f.categoryPath });
  };

  it('asocia productos reales a su ingrediente', () => {
    expect(map('Filetes pechuga de pollo')).toBe('pechuga_pollo');
    expect(map('Filetes pechuga de pavo')).toBe('pavo_pechuga');
    expect(map('Huevos grandes L')).toBe('huevo');
    expect(map('Leche semidesnatada Hacendado')).toBe('leche');
    expect(map('Leche semidesnatada sin lactosa')).toBe('leche_sin_lactosa');
    expect(map('Bebida de avena')).toBe('bebida_avena');
    expect(map('Tallarines Hacendado')).toBe('pasta_tallarin');
    expect(map('Spaghetti fino')).toBe('pasta_espagueti');
    expect(map('Macarrón rayado integral')).toBe('pasta_macarron');
    expect(map('Placas para lasaña')).toBe('lasana_placas');
    expect(map('Fideo cabello de ángel')).toBe('pasta_fideo');
    expect(map('Limones')).toBe('limon');
    expect(map('Aguacates')).toBe('aguacate');
    expect(map('Kiwis verdes')).toBe('kiwi');
  });

  it('no asocia lo que no es el ingrediente', () => {
    expect(map('Fideos orientales Yatekomo')).toBeNull();
    expect(map('Noodles orientales')).toBeNull();
    expect(map('Batido de chocolate ColaCao')).toBeNull();
    expect(map('Crema de vinagre balsámico')).toBeNull();
  });

  it('todo producto asociado tiene un slug válido', () => {
    for (const f of fixtureProducts()) {
      const slug = matchIngredient({ externalId: f.product.id, name: f.product.display_name, categoryPath: f.categoryPath });
      if (slug) expect(validSlugs.has(slug)).toBe(true);
    }
  });
});
