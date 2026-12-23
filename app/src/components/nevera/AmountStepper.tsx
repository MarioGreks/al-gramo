import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { FontSize, FontWeight, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { amountStep, amountToText, formatPantryAmount, parseAmount } from '@/lib/data';
import type { AmountUnit } from '@/lib/planner';

type Props = {
  unit: AmountUnit;
  /** Cantidad actual (null = el campo está vacío o no es válido). */
  value: number | null;
  onChange: (value: number | null) => void;
};

function StepButton({ label, symbol, onPress }: { label: string; symbol: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.step,
        { backgroundColor: theme.primarySoft, borderColor: theme.primary },
        pressed && { opacity: 0.8 },
      ]}>
      <Text style={[styles.stepText, { color: theme.primary }]}>{symbol}</Text>
    </Pressable>
  );
}

/** Botones grandes −/+ (paso según la unidad) con un campo numérico en medio. */
export function AmountStepper({ unit, value, onChange }: Props) {
  const theme = useTheme();
  const step = amountStep(unit);
  const [text, setText] = useState(value === null ? '' : amountToText(value));

  function change(next: number | null) {
    setText(next === null ? '' : amountToText(next));
    onChange(next);
  }

  return (
    <View style={styles.box}>
      <View style={styles.line}>
        <StepButton label={`Quitar ${formatPantryAmount(step, unit)}`} symbol="−" onPress={() => change(Math.max(0, (value ?? 0) - step))} />
        <TextInput
          accessibilityLabel={`Cantidad en ${unit}`}
          value={text}
          onChangeText={(t) => {
            setText(t);
            onChange(parseAmount(t));
          }}
          keyboardType="decimal-pad"
          selectTextOnFocus
          maxLength={8}
          style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.borderStrong, color: theme.text }]}
        />
        <StepButton label={`Añadir ${formatPantryAmount(step, unit)}`} symbol="+" onPress={() => change((value ?? 0) + step)} />
      </View>
      <Text style={[styles.unit, { color: theme.textSecondary }]}>
        En {unit === 'g' ? 'gramos' : unit === 'ml' ? 'mililitros' : 'unidades'} (de {step} en {step})
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.sm, alignItems: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  step: {
    width: 72,
    height: 72,
    borderRadius: Radius.md,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { fontSize: 40, fontWeight: FontWeight.bold, lineHeight: 46 },
  input: {
    flex: 1,
    minHeight: TouchTarget + 16,
    borderWidth: 2,
    borderRadius: Radius.md,
    textAlign: 'center',
    fontSize: FontSize.display,
    fontWeight: FontWeight.bold,
  },
  unit: { fontSize: FontSize.label },
});
