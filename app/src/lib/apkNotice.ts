/**
 * ¿Hay que avisar de que toca instalar una APK nueva? Solo si se sabe el runtimeVersion de la
 * instalada, hay aviso activado en la base y no coinciden.
 */
export function needsNewApk(
  installed: string | null | undefined,
  release: { runtime_version: string } | null | undefined,
): boolean {
  return !!installed && !!release && release.runtime_version !== installed;
}
