import { describe, expect, it } from 'vitest';

import { needsNewApk } from './apkNotice';

describe('needsNewApk', () => {
  const release = { runtime_version: '1.0.2' };

  it('avisa si la APK instalada tiene otro runtimeVersion', () => {
    expect(needsNewApk('1.0.1', release)).toBe(true);
  });

  it('no avisa si ya es el mismo, no hay fila o no se sabe el instalado', () => {
    expect(needsNewApk('1.0.2', release)).toBe(false);
    expect(needsNewApk('1.0.1', null)).toBe(false);
    expect(needsNewApk(null, release)).toBe(false);
  });
});
