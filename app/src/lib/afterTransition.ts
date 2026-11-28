/**
 * Retrasa un trabajo hasta que termina la transición entre pestañas (~180 ms), para que
 * recargar datos al volver a una pestaña no compita con la animación y la entorpezca.
 * Devuelve la función para cancelarlo (útil como limpieza de useFocusEffect).
 */
export function afterTransition(work: () => void, ms = 220): () => void {
  const timer = setTimeout(work, ms);
  return () => clearTimeout(timer);
}
