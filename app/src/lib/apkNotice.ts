/**
 * ¿Hay que avisar de que toca instalar una APK nueva? Solo si se sabe el runtimeVersion de la
 * instalada y no coincide con el del aviso activado en la base.
 */
export function needsNewApk(
  installed: string | null | undefined,
  release: { runtime_version: string },
): boolean {
  return !!installed && release.runtime_version !== installed;
}
