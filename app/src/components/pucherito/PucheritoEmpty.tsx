import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';

import type { PucheritoMood } from './Pucherito';
import { PucheritoTalk } from './PucheritoTalk';

type Props = {
  /** Lo que dice Pucherito. */
  text: string;
  mood?: PucheritoMood;
  /** Botón u otra acción debajo (opcional). */
  children?: ReactNode;
};

/** Estado vacío (o de error) con Pucherito grande y su bocadillo, más una acción opcional. */
export function PucheritoEmpty({ text, mood = 'idle', children }: Props) {
  return (
    <View style={styles.container}>
      <PucheritoTalk text={text} mood={mood} size={170} />
      {children ? <View style={styles.action}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.lg,
    paddingHorizontal: Spacing.md,
  },
  action: { alignSelf: 'stretch', gap: Spacing.md },
});
