/**
 * Cola en serie: las tareas corren de una en una. Si ya hay otra con la misma clave esperando
 * (sin empezar), no se encola otra: basta con una ejecución tras la actual. Nunca rechaza.
 */
export function createSerialQueue() {
  let tail: Promise<void> | null = null;
  const queued = new Map<string, Promise<void>>();

  return function run(key: string, task: () => Promise<void>): Promise<void> {
    const queuedSame = queued.get(key);
    if (queuedSame) return queuedSame;

    const prev = tail;
    const exec = async () => {
      try {
        await task();
      } catch {
        // la tarea gestiona sus propios errores; la cola sigue
      }
    };
    const p: Promise<void> = (prev ? prev.then(() => (queued.delete(key), exec())) : exec()).finally(() => {
      if (tail === p) tail = null;
    });
    if (prev) queued.set(key, p);
    tail = p;
    return p;
  };
}
