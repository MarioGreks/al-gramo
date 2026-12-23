/**
 * Cliente HTTP educado: una petición cada ~1 s, secuencial, con reintentos
 * y espera creciente ante 429 y errores 5xx.
 */

// Solo ASCII: con una tilde, Ahorramas responde 403.
export const USER_AGENT = 'AlGramo/0.1 (proyecto personal sin animo de lucro)';

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export interface PoliteClientOptions {
  /** Pausa mínima entre peticiones (ms). */
  minIntervalMs?: number;
  maxRetries?: number;
  /** Espera base para el primer reintento (ms); se duplica en cada intento. */
  backoffMs?: number;
}

export class PoliteClient {
  private lastRequestAt = 0;
  private readonly minIntervalMs: number;
  private readonly maxRetries: number;
  private readonly backoffMs: number;

  constructor(opts: PoliteClientOptions = {}) {
    this.minIntervalMs = opts.minIntervalMs ?? 1000;
    this.maxRetries = opts.maxRetries ?? 5;
    this.backoffMs = opts.backoffMs ?? 3000;
  }

  async getJson<T>(url: string): Promise<T> {
    return JSON.parse(await this.getText(url, 'application/json')) as T;
  }

  async getText(url: string, accept = 'text/html'): Promise<string> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const wait = this.lastRequestAt + this.minIntervalMs - Date.now();
      if (wait > 0) await sleep(wait);
      this.lastRequestAt = Date.now();

      let retryAfterMs = 0;
      try {
        const res = await fetch(url, {
          headers: { 'User-Agent': USER_AGENT, Accept: accept },
        });
        if (res.ok) return await res.text();
        lastError = new Error(`HTTP ${res.status} en ${url}`);
        if (res.status !== 429 && res.status < 500) throw lastError; // 4xx: no reintentar
        const header = Number(res.headers.get('retry-after'));
        if (Number.isFinite(header) && header > 0) retryAfterMs = header * 1000;
      } catch (err) {
        if (err === lastError) throw err;
        lastError = err; // fallo de red: se reintenta
      }
      if (attempt < this.maxRetries) {
        await sleep(Math.max(retryAfterMs, this.backoffMs * 2 ** attempt));
      }
    }
    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  }
}
