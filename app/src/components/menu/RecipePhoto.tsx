import { Image } from 'expo-image';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { FontSize, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { RecipePhoto as Photo } from '@/lib/data';

/** Wikimedia pide identificar la aplicación que enlaza sus imágenes. */
const HEADERS = { 'User-Agent': 'AlGramo/1.0 (app Android)' };

function CreditLink({ label, hint, url }: { label: string; hint: string; url: string }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={() => void Linking.openURL(url).catch((e) => console.warn('No se pudo abrir el enlace', e))}
      style={styles.link}>
      <Text style={[styles.credit, { color: theme.textSecondary }]}>{label}</Text>
    </Pressable>
  );
}

/**
 * Foto de una receta con su crédito. Si no carga (p. ej. sin conexión) no se muestra nada.
 * Quien la use debe poner `key={photo.url}` para que el fallo de una no oculte otra.
 */
export function RecipePhoto({ photo, title }: { photo: Photo; title: string }) {
  const theme = useTheme();
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <View>
      <Image
        source={{ uri: photo.url, headers: HEADERS }}
        style={[styles.image, { backgroundColor: theme.surfaceMuted }]}
        contentFit="cover"
        cachePolicy="disk"
        accessible
        accessibilityLabel={`Foto de ${title}`}
        onError={() => setFailed(true)}
      />
      <View style={styles.credits}>
        <CreditLink
          label={`Foto: ${photo.title ? `«${photo.title}», ` : ''}${photo.author} (recortada)`}
          hint="Abre la página de la foto"
          url={photo.sourceUrl}
        />
        {photo.licenseUrl ? (
          <CreditLink label={photo.license} hint="Abre el texto de la licencia" url={photo.licenseUrl} />
        ) : (
          <Text style={[styles.credit, styles.link, { color: theme.textSecondary }]}>{photo.license}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', aspectRatio: 3 / 2, maxHeight: 200, borderRadius: Radius.md },
  credits: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.md },
  link: { minHeight: TouchTarget, justifyContent: 'center', maxWidth: '100%' },
  credit: { fontSize: FontSize.label, textDecorationLine: 'underline' },
});
