import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { ScreenTitle } from '@/components/ScreenTitle';

export default function MenuScreen() {
  return (
    <Screen>
      <ScreenTitle>Menú</ScreenTitle>
      <EmptyState
        icon="restaurant-outline"
        title="Aún no hay menú"
        text="Aquí verás qué se come cada día de la semana, en la comida y en la cena."
      />
    </Screen>
  );
}
