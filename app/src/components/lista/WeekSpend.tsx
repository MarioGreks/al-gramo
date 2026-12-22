import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';

import { Button } from '@/components/Button';
import { formatPrice, loadReceipts, totalSpent } from '@/lib/data';

/** Gasto de la semana según los tickets guardados; abre el historial. */
export function WeekSpend({ householdId, week }: { householdId: string; week: string }) {
  const [spent, setSpent] = useState<{ week: string; total: number } | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadReceipts(householdId, week, week)
        .then((receipts) => active && setSpent({ week, total: totalSpent(receipts) }))
        // Sin el dato, el botón sigue llevando al historial, que explica el error.
        .catch((e) => console.warn('No se pudo cargar el gasto de la semana', e));
      return () => {
        active = false;
      };
    }, [householdId, week]),
  );

  return (
    <Button
      title={spent?.week === week ? `Gasto de la semana: ${formatPrice(spent.total)}` : 'Ver el gasto'}
      variant="secondary"
      onPress={() => router.push(`/gasto?semana=${week}` as Href)}
    />
  );
}
