import type { PucheritoMood } from '@/components/pucherito/Pucherito';

/**
 * Cola de diálogos. Vive fuera de React para que también se pueda llamar desde código que no
 * es un componente (ganchos, utilidades). El `DialogProvider` la escucha y los va mostrando
 * de uno en uno: si llega otro mientras hay uno abierto, espera su turno.
 */

export type DialogButtonStyle = 'default' | 'destructive' | 'cancel';

export type DialogButton = { text: string; value: unknown; style: DialogButtonStyle };

export type DialogRequest = {
  title: string;
  message?: string;
  mood?: PucheritoMood;
  buttons: DialogButton[];
  /** Lo que se devuelve al pulsar el botón atrás de Android. */
  cancelValue: unknown;
  resolve: (value: unknown) => void;
};

const queue: DialogRequest[] = [];
let listener: (() => void) | null = null;

/** Añade un diálogo a la cola y avisa al provider. */
export function enqueue(request: DialogRequest): void {
  queue.push(request);
  listener?.();
}

/** Saca el siguiente diálogo pendiente, o null si no hay. */
export function takeNext(): DialogRequest | null {
  return queue.shift() ?? null;
}

/** El provider se registra aquí; devuelve la función para darse de baja. */
export function subscribe(fn: () => void): () => void {
  listener = fn;
  return () => {
    if (listener === fn) listener = null;
  };
}

export type ConfirmOptions = {
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  mood?: PucheritoMood;
};

export type NotifyOptions = {
  title: string;
  message?: string;
  okText?: string;
  mood?: PucheritoMood;
};

export type ChooseOption<T> = { text: string; value: T; style?: DialogButtonStyle };

export type ChooseOptions<T> = {
  title: string;
  message?: string;
  options: ChooseOption<T>[];
  mood?: PucheritoMood;
};

/** Pide confirmación: true si acepta, false si cancela o pulsa atrás. */
function confirm(o: ConfirmOptions): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    enqueue({
      title: o.title,
      message: o.message,
      mood: o.mood ?? (o.destructive ? 'worried' : undefined),
      cancelValue: false,
      resolve: (v) => resolve(v === true),
      buttons: [
        { text: o.confirmText ?? 'Aceptar', value: true, style: o.destructive ? 'destructive' : 'default' },
        { text: o.cancelText ?? 'Cancelar', value: false, style: 'cancel' },
      ],
    });
  });
}

/** Aviso con un solo botón; se resuelve al cerrarlo. */
function notify(o: NotifyOptions): Promise<void> {
  return new Promise<void>((resolve) => {
    enqueue({
      title: o.title,
      message: o.message,
      mood: o.mood,
      cancelValue: undefined,
      resolve: () => resolve(),
      buttons: [{ text: o.okText ?? 'Vale', value: undefined, style: 'default' }],
    });
  });
}

/** Varias opciones; devuelve el valor elegido, o null si se cierra con atrás sin opción de cancelar. */
function choose<T>(o: ChooseOptions<T>): Promise<T | null> {
  const cancel = o.options.find((b) => b.style === 'cancel');
  return new Promise<T | null>((resolve) => {
    enqueue({
      title: o.title,
      message: o.message,
      mood: o.mood,
      cancelValue: cancel ? cancel.value : null,
      resolve: (v) => resolve(v as T | null),
      buttons: o.options.map((b) => ({ text: b.text, value: b.value, style: b.style ?? 'default' })),
    });
  });
}

/** Misma API que `useDialog()`, para código que no es un componente. */
export const dialog = { confirm, notify, choose };

export type DialogApi = typeof dialog;
