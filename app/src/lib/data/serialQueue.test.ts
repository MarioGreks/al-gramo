import { describe, expect, it } from 'vitest';

import { createSerialQueue } from './serialQueue';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
}

describe('createSerialQueue', () => {
  it('la segunda empieza cuando acaba la primera', async () => {
    const run = createSerialQueue();
    const log: string[] = [];
    const d1 = deferred();
    const p1 = run('m', async () => {
      log.push('1 empieza');
      await d1.promise;
      log.push('1 acaba');
    });
    const d2 = deferred();
    const p2 = run('otro', async () => {
      log.push('2 empieza');
      await d2.promise;
    });
    await Promise.resolve();
    expect(log).toEqual(['1 empieza']);
    d1.resolve();
    await p1;
    await Promise.resolve();
    expect(log).toEqual(['1 empieza', '1 acaba', '2 empieza']);
    d2.resolve();
    await p2;
  });

  it('tres seguidas con la misma clave: solo se ejecutan dos', async () => {
    const run = createSerialQueue();
    let calls = 0;
    const d1 = deferred();
    const p1 = run('m', async () => {
      calls++;
      await d1.promise;
    });
    const p2 = run('m', async () => {
      calls++;
    });
    const p3 = run('m', async () => {
      calls++;
    });
    d1.resolve();
    await Promise.all([p1, p2, p3]);
    expect(calls).toBe(2);
  });

  it('un fallo no bloquea la cola', async () => {
    const run = createSerialQueue();
    await run('m', async () => {
      throw new Error('x');
    });
    let ok = false;
    await run('m', async () => {
      ok = true;
    });
    expect(ok).toBe(true);
  });
});
