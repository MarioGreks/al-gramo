import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { ScreenTitle } from '@/components/ScreenTitle';

export default function ListaScreen() {
  return (
    <Screen>
      <ScreenTitle>Lista</ScreenTitle>
      <EmptyState
        icon="cart-outline"
        title="La lista está vacía"
        text="Aquí aparecerán los ingredientes de tu menú, calculados al gramo y con productos reales del súper."
      />
    </Screen>
  );
}
