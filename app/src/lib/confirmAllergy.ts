import { dialog } from '@/components/dialog/DialogProvider';

/** Pide confirmación antes de dar a alguien un plato que puede no sentarle bien. */
export function confirmAllergy(names: string[]): Promise<boolean> {
  return dialog.confirm({
    title: 'Ojo con las alergias',
    message: `Esto puede no sentarle bien a ${names.join(' y ')}.`,
    confirmText: 'Añadir igualmente',
    cancelText: 'Cancelar',
    mood: 'worried',
  });
}
