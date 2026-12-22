/** Frases de Pucherito: cocinero cariñoso, de tú y en corto. Lógica pura (sin React). */
import { formatPrice } from '@/lib/data/shoppingRows';

export const bienvenida =
  '¡Hola! Soy Pucherito. Te ayudo a preparar la comida de la semana sin tirar nada.';

export const vacioMenu =
  'Aún no hay menú esta semana. Dame un momento y os preparo comida y cena con lo que os gusta.';

export const vacioLista =
  'Aquí aparecerá la lista de la compra, calculada al gramo con tu menú. Todavía no hay nada.';

export const vacioNevera =
  'Tu nevera está vacía por ahora. Se llena sola cuando tachas la lista de la compra, o puedes añadir algo a mano.';

export const errorConexion =
  'Vaya, no consigo conectar. Mira si tienes internet y lo intentamos otra vez.';

export const platoCocinado = '¡Qué rico! He quitado los ingredientes de la nevera.';

export const cosquillas = [
  '¡Ay, que me haces cosquillas!',
  '¡Jajaja! Con cuidado, que estoy hirviendo de risa.',
  '¡Eso es el vapor, que me hace cosquillas por dentro!',
  '¡Para, para, que se me mueve la tapa!',
];

/** Frase de menú listo; con el importe aproximado de la compra si se conoce. */
export function menuListo(importe?: number | null): string {
  if (importe != null && Number.isFinite(importe) && importe > 0) {
    return `¡Menú listo! La compra sale por unos ${Math.round(importe)} euros.`;
  }
  return '¡Menú listo! Ya tenéis comida y cena para toda la semana.';
}

/** Aviso cuando ni sustituyendo platos se llega al presupuesto. */
export function presupuestoSuperado(presupuesto: number, importe: number): string {
  return `No he podido bajar de ${Math.round(presupuesto)} €: el menú sale por unos ${Math.round(importe)} €.`;
}

export const consejos = [
  'Las lentejas y los garbanzos secos no necesitan remojo largo si los cueces con paciencia.',
  'Guarda el agua de cocer las verduras: de caldo queda de maravilla.',
  'El pan duro no se tira: rallado para rebozar o en sopas de ajo.',
  'Mira la nevera antes de ir a comprar. Lo que ya tienes no se paga dos veces.',
  'Las verduras algo mustias van perfectas a una sopa o a un sofrito.',
  'Congela el pan que no vayas a gastar hoy y sácalo a rebanadas.',
  'Cocina un poco de más del plato base y tienes la cena de mañana hecha.',
  'Los plátanos muy maduros no se tiran: tortitas, bizcocho o un batido.',
  'Fecha de consumo preferente no es fecha de caducidad: huele, mira y confía en tus sentidos.',
  'Pon lo más antiguo delante en la nevera y lo nuevo detrás. Así se gasta primero.',
  'Las legumbres de bote son un salvavidas, pero con las secas ahorras mucho más.',
  'Un buen sofrito a fuego lento le da sabor a casi cualquier guiso.',
  'Las cáscaras y los huesos de pollo, con agua y un rato de fuego, hacen un caldo estupendo.',
  'Compra fruta y verdura de temporada: sabe mejor y cuesta menos.',
  'Prueba la sal al final. Siempre se puede añadir, pero no quitar.',
  'Deja reposar la carne unos minutos antes de cortarla: queda más jugosa.',
  'El arroz sobrante, en la nevera enseguida y se come en un par de días.',
  'Haz la lista antes de salir y no vayas con hambre: se compra menos de más.',
  'Lava las hierbas frescas, sécalas y guárdalas en un paño: duran el doble.',
  'Una tortilla salva cualquier cena: patatas, verduras sobrantes, lo que haya.',
  'Raciones al gusto de cada uno: es mejor repetir que dejar comida en el plato.',
  'Etiqueta con la fecha lo que congeles. Dentro de un mes lo agradecerás.',
  'Hervir las patatas con piel evita que se deshagan y conservan mejor el sabor.',
];

/** Un plato del menú, lo justo para decidir el consejo. */
export type PlatoMenu = {
  title: string;
  /** Lleva legumbre seca (lentejas, garbanzos o alubias secas) entre sus ingredientes. */
  legumbreSeca: boolean;
};

function aFecha(fecha: Date | string): Date {
  if (typeof fecha === 'string') {
    const [y, m, d] = fecha.split('-').map(Number);
    return new Date(y, (m ?? 1) - 1, d ?? 1);
  }
  return fecha;
}

/** Día del año (1-366) en calendario local, estable para rotar consejos. */
function diaDelAnio(fecha: Date): number {
  const inicio = new Date(fecha.getFullYear(), 0, 0);
  const diff = Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) -
    Date.UTC(inicio.getFullYear(), inicio.getMonth(), inicio.getDate());
  return Math.round(diff / 86_400_000);
}

/**
 * Consejo del día. `platosDeManana` son los platos del menú de mañana: si alguno lleva
 * legumbre seca, recuerda ponerla en remojo esta noche; si no, rota los consejos por fecha.
 */
export function consejoDelDia(fecha: Date | string, platosDeManana: PlatoMenu[] = []): string {
  const d = aFecha(fecha);
  const conLegumbre = platosDeManana.find((p) => p.legumbreSeca);
  if (conLegumbre) {
    return `Mañana toca ${conLegumbre.title.toLowerCase()}. Pon las legumbres en remojo esta noche y saldrán tiernas.`;
  }
  const indice = (diaDelAnio(d) + d.getFullYear()) % consejos.length;
  return consejos[indice];
}

/** Elige un elemento de la lista según una semilla numérica (estable). */
export function elegir<T>(lista: T[], semilla: number): T {
  return lista[Math.abs(Math.floor(semilla)) % lista.length];
}

/** Aviso al hacer la lista de la compra, con el importe aproximado si se conoce. */
export function listaHecha(importe?: number | null): string {
  if (importe != null && Number.isFinite(importe) && importe > 0) {
    return `¡Lista hecha! La compra os saldrá por unos ${Math.round(importe)} euros.`;
  }
  return '¡Lista hecha! Ya tenéis la compra de la semana.';
}

/** Celebración al tachar lo último de la lista. */
export function compraTerminada(total?: number | null): string {
  if (total != null && Number.isFinite(total) && total > 0) {
    return `¡Compra terminada! Hoy os ha salido por unos ${Math.round(total)} euros. ¡A guardarlo todo!`;
  }
  return '¡Compra terminada! Todo en el carro. ¡A guardarlo todo!';
}

/** Consejo al abrir la nevera con cosas que llevan días: nombra hasta 3 ingredientes. */
export function ojoNevera(nombres: string[]): string {
  const lista = [...new Set(nombres.map((n) => n.trim().toLowerCase()).filter(Boolean))];
  if (lista.length === 0) return '';
  if (lista.length === 1) return `Ojo, lleva días en la nevera: ${lista[0]}. Conviene gastarlo pronto.`;
  const vistos = lista.slice(0, 3);
  const resto = lista.length - vistos.length;
  const texto =
    resto > 0
      ? `${vistos.join(', ')} y ${resto === 1 ? 'otro más' : `otros ${resto} más`}`
      : `${vistos.slice(0, -1).join(', ')} y ${vistos[vistos.length - 1]}`;
  return `Ojo, llevan días en la nevera: ${texto}. Conviene gastarlos pronto.`;
}

/** Aviso tras añadir a la nevera lo reconocido en una foto. */
export function fotoAnadida(n: number): string {
  if (n <= 1) return '¡Apuntado! He añadido 1 cosa a la nevera.';
  return `¡Apuntado! He añadido ${n} cosas a la nevera.`;
}

/** Aviso tras añadir a la nevera lo que se ha dicho por audio. */
export function vozAnadida(n: number): string {
  if (n <= 1) return '¡Te he oído! He apuntado 1 cosa en la nevera.';
  return `¡Te he oído! He apuntado ${n} cosas en la nevera.`;
}

/** Aviso tras guardar un ticket de compra. */
export function ticketGuardado(total: number): string {
  return `¡Apuntado! ${formatPrice(total)} en la compra de la semana.`;
}
