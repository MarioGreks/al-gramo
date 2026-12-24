const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

const SERVICE = 'com.google.android.datatransport.runtime.backends.TransportBackendDiscovery';
const BACKEND = 'backend:com.google.android.datatransport.cct.CctBackendFactory';

/**
 * ML Kit (lector de tickets) manda métricas de uso a Google. Sin este registro, su librería de envío
 * no encuentra a dónde mandarlas y las descarta. Si se quita, los datos vuelven a salir del móvil.
 */
module.exports = (config) =>
  withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults;
    manifest.manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
    app.service = (app.service ?? []).filter((s) => s.$['android:name'] !== SERVICE);
    app.service.push({
      $: { 'android:name': SERVICE },
      'meta-data': [{ $: { 'android:name': BACKEND, 'tools:node': 'remove' } }],
    });
    return mod;
  });
