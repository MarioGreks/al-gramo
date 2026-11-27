/** Supabase devuelve como mucho 1000 filas por consulta. */
export const PAGE_SIZE = 1000;

type PageResult<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/**
 * Lee todas las filas de una consulta paginando con .range() de 1000 en 1000.
 * `buildQuery(from, to)` debe devolver la consulta con .range(from, to) ya aplicado
 * (y un .order() estable para que las páginas no se solapen).
 */
export async function fetchAll<T>(buildQuery: (from: number, to: number) => PageResult<T>): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await buildQuery(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    all.push(...rows);
    if (rows.length < PAGE_SIZE) break;
  }
  return all;
}
