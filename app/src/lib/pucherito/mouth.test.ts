import { describe, expect, it } from 'vitest';

import { mouthOpenFor, normalizeChar, pauseFor, vowelOf } from './mouth';

describe('mouthOpenFor', () => {
  it('abre más o menos según la vocal', () => {
    expect(mouthOpenFor('a')).toBe(1);
    expect(mouthOpenFor('o')).toBe(0.85);
    expect(mouthOpenFor('e')).toBe(0.7);
    expect(mouthOpenFor('u')).toBe(0.5);
    expect(mouthOpenFor('i')).toBe(0.45);
  });

  it('ignora tildes y mayúsculas', () => {
    expect(mouthOpenFor('Á')).toBe(1);
    expect(mouthOpenFor('é')).toBe(0.7);
    expect(mouthOpenFor('ü')).toBe(0.5);
    expect(normalizeChar('Ó')).toBe('o');
  });

  it('las consonantes abren poco y el resto cierra la boca', () => {
    expect(mouthOpenFor('t')).toBe(0.25);
    expect(mouthOpenFor('ñ')).toBe(0.25);
    expect(mouthOpenFor(' ')).toBe(0);
    expect(mouthOpenFor('.')).toBe(0);
    expect(mouthOpenFor('¡')).toBe(0);
    expect(mouthOpenFor('3')).toBe(0);
  });
});

describe('vowelOf y pauseFor', () => {
  it('detecta vocales', () => {
    expect(vowelOf('í')).toBe('i');
    expect(vowelOf('z')).toBeNull();
  });

  it('pausa más en los puntos que en las comas', () => {
    expect(pauseFor(',')).toBe(160);
    expect(pauseFor('.')).toBe(320);
    expect(pauseFor('!')).toBe(320);
    expect(pauseFor('?')).toBe(320);
    expect(pauseFor('…')).toBe(320);
    expect(pauseFor('a')).toBe(0);
  });
});
