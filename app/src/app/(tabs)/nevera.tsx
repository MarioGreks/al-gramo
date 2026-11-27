import { PucheritoEmpty } from '@/components/pucherito/PucheritoEmpty';
import { Screen } from '@/components/Screen';
import { ScreenTitle } from '@/components/ScreenTitle';
import { vacioNevera } from '@/lib/pucherito/frases';

export default function NeveraScreen() {
  return (
    <Screen>
      <ScreenTitle>Nevera</ScreenTitle>
      <PucheritoEmpty text={vacioNevera} />
    </Screen>
  );
}
