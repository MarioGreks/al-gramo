import { describe, expect, it } from 'vitest';
import { ing, prod } from './fixtures';
import { DEFAULT_SUBSTITUTES, resolveProductIngredient } from './substitutes';

const cebolla = ing('cebolla');
const cebolleta = ing('cebolleta');
const ingredients = [cebolla, cebolleta, ing('perejil'), ing('cebollino')];

describe('resolveProductIngredient', () => {
  it('devuelve el propio ingrediente si tiene producto', () => {
    const products = [prod('cebolleta', 200, 'g', 1)];
    expect(resolveProductIngredient(cebolleta.id, { ingredients, products })?.slug).toBe('cebolleta');
  });

  it('sustituye cebolleta por cebolla cuando no hay producto de cebolleta', () => {
    const products = [prod('cebolla', 1000, 'g', 1.2)];
    expect(resolveProductIngredient(cebolleta.id, { ingredients, products })?.slug).toBe('cebolla');
  });

  it('devuelve null si no hay producto ni sustituto', () => {
    expect(resolveProductIngredient(cebolleta.id, { ingredients, products: [] })).toBeNull();
  });

  it('respeta el orden de preferencia de los sustitutos', () => {
    const products = [prod('cebolla', 1000, 'g', 1.2), prod('perejil', 50, 'g', 0.9)];
    expect(resolveProductIngredient('i-cebollino', { ingredients, products })?.slug).toBe('perejil');
  });

  it('no acepta un sustituto que añada alérgenos', () => {
    const conLactosa = ing('cebolla', { allergens: ['lactosa'] });
    const products = [prod('cebolla', 1000, 'g', 1.2)];
    const r = resolveProductIngredient(cebolleta.id, {
      ingredients: [conLactosa, cebolleta],
      products,
    });
    expect(r).toBeNull();
  });

  it('admite un mapa de sustitutos propio y el de por defecto incluye cebolleta', () => {
    expect(DEFAULT_SUBSTITUTES.cebolleta).toEqual(['cebolla']);
    const products = [prod('perejil', 50, 'g', 0.9)];
    const r = resolveProductIngredient(cebolleta.id, {
      ingredients,
      products,
      substitutes: { cebolleta: ['perejil'] },
    });
    expect(r?.slug).toBe('perejil');
  });

  it('ingrediente desconocido devuelve null', () => {
    expect(resolveProductIngredient('nope', { ingredients, products: [] })).toBeNull();
  });
});
