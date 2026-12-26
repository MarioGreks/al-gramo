import { useContext, type ComponentRef, type Ref } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { FocusScrollContext } from '@/components/KeyboardAwareScrollView';
import { FontSize, FontWeight, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type TextFieldProps = TextInputProps & {
  label?: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

/** Campo de texto grande con etiqueta opcional. */
export function TextField({ label, style, onFocus, ...rest }: TextFieldProps) {
  const theme = useTheme();
  const scrollToField = useContext(FocusScrollContext);
  return (
    <View style={styles.wrapper}>
      {label ? <Text style={[styles.label, { color: theme.text }]}>{label}</Text> : null}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.textSecondary}
        style={[
          styles.input,
          { backgroundColor: theme.surface, borderColor: theme.borderStrong, color: theme.text },
          style,
        ]}
        onFocus={(e) => {
          onFocus?.(e);
          scrollToField?.();
        }}
        {...rest}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.sm },
  label: { fontSize: FontSize.body, fontWeight: FontWeight.semibold },
  input: {
    minHeight: TouchTarget,
    borderWidth: 2,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    fontSize: FontSize.bodyLarge,
  },
});
