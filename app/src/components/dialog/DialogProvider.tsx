import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal } from 'react-native';

import { DialogCard } from './DialogCard';
import { dialog, subscribe, takeNext, type DialogApi, type DialogRequest } from './dialogBus';

export { dialog };

/**
 * Diálogos propios de la app, en lugar del `Alert` nativo de Android:
 * `const dlg = useDialog(); if (await dlg.confirm({ title: '...' })) { ... }`.
 * Desde código que no es un componente se usa `dialog` directamente.
 */
export function useDialog(): DialogApi {
  return dialog;
}

type Current = { id: number; request: DialogRequest };

/** Muestra los diálogos de la cola de uno en uno. Va en el layout raíz. */
export function DialogProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Current | null>(null);
  const currentRef = useRef<Current | null>(null);
  const counter = useRef(0);

  // Pasa al siguiente diálogo pendiente (o a ninguno) y lo deja a la vista.
  const showNext = useCallback(() => {
    const next = takeNext();
    currentRef.current = next ? { id: ++counter.current, request: next } : null;
    setCurrent(currentRef.current);
  }, []);

  useEffect(() => {
    const unsubscribe = subscribe(() => {
      if (!currentRef.current) showNext();
    });
    if (!currentRef.current) showNext(); // por si algún diálogo llegó antes de montarse
    return unsubscribe;
  }, [showNext]);

  const answer = useCallback(
    (value: unknown) => {
      const open = currentRef.current;
      if (!open) return;
      open.request.resolve(value);
      showNext();
    },
    [showNext],
  );

  return (
    <>
      {children}
      {current ? (
        <Modal
          key={current.id}
          transparent
          animationType="none"
          statusBarTranslucent
          navigationBarTranslucent
          onRequestClose={() => answer(current.request.cancelValue)}>
          <DialogCard request={current.request} onAnswer={answer} />
        </Modal>
      ) : null}
    </>
  );
}
