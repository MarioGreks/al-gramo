import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { ScreenTitle } from '@/components/ScreenTitle';

export default function NeveraScreen() {
  return (
    <Screen>
      <ScreenTitle>Nevera</ScreenTitle>
      <EmptyState
        icon="snow-outline"
        title="La nevera está vacía"
        text="Aquí verás lo que tienes en casa y lo que caduca pronto, para no tirar comida."
      />
    </Screen>
  );
}
