import { PucheritoEmpty } from '@/components/pucherito/PucheritoEmpty';
import { Screen } from '@/components/Screen';
import { ScreenTitle } from '@/components/ScreenTitle';
import { vacioLista } from '@/lib/pucherito/frases';

export default function ListaScreen() {
  return (
    <Screen>
      <ScreenTitle>Lista</ScreenTitle>
      <PucheritoEmpty text={vacioLista} />
    </Screen>
  );
}
