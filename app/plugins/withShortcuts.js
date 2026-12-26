const fs = require('fs');
const path = require('path');
const { AndroidConfig, withAndroidManifest, withDangerousMod, withStringsXml } = require('expo/config-plugins');

/** Accesos al mantener pulsado el icono, en el orden en que se ven. Dibujos de Material Icons (Apache 2.0), de 24 × 24. */
const SHORTCUTS = [
  {
    id: 'lista',
    label: 'Lista',
    uri: 'algramo://lista',
    icon: 'M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49c.08-.14.12-.31.12-.48 0-.55-.45-1-1-1H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z',
  },
  {
    id: 'anadir',
    label: 'Añadir a la lista',
    uri: 'algramo://lista?accion=anadir',
    icon: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
  },
  {
    id: 'ticket',
    label: 'Leer un ticket',
    uri: 'algramo://lista?accion=ticket',
    icon: 'M18 17H6v-2h12v2zm0-4H6v-2h12v2zm0-4H6V7h12v2zM3 22l1.5-1.5L6 22l1.5-1.5L9 22l1.5-1.5L12 22l1.5-1.5L15 22l1.5-1.5L18 22l1.5-1.5L21 22V2l-1.5 1.5L18 2l-1.5 1.5L15 2l-1.5 1.5L12 2l-1.5 1.5L9 2 7.5 3.5 6 2 4.5 3.5 3 2v20z',
  },
  {
    id: 'cena',
    label: 'Cena de hoy',
    uri: 'algramo://cena',
    icon: 'M11 9H9V2H7v7H5V2H3v7c0 2.12 1.66 3.84 3.75 3.97V22h2.5v-9.03C11.34 12.84 13 11.12 13 9V2h-2v7zm5-3v8h2.5v8H21V2c-2.76 0-5 2.24-5 4z',
  },
];

const HEADER = '<?xml version="1.0" encoding="utf-8"?>\n';
const ANDROID = 'xmlns:android="http://schemas.android.com/apk/res/android"';

// Círculo con el verde suave de la app y el dibujo centrado en verde (colores de src/constants/theme.ts).
const iconXml = ({ icon }) => `${HEADER}<vector ${ANDROID} android:width="48dp" android:height="48dp" android:viewportWidth="48" android:viewportHeight="48">
  <path android:fillColor="#D8EBE1" android:pathData="M24 2a22 22 0 1 0 0 44a22 22 0 1 0 0-44z"/>
  <group android:translateX="12" android:translateY="12">
    <path android:fillColor="#24704F" android:pathData="${icon}"/>
  </group>
</vector>
`;

const shortcutsXml = (appPackage) => `${HEADER}<shortcuts ${ANDROID}>
${SHORTCUTS.map(
  ({ id, uri }) => `  <shortcut android:shortcutId="${id}" android:enabled="true" android:icon="@drawable/shortcut_${id}" android:shortcutShortLabel="@string/shortcut_${id}">
    <intent android:action="android.intent.action.VIEW" android:data="${uri}" android:targetPackage="${appPackage}" android:targetClass="${appPackage}.MainActivity"/>
  </shortcut>`,
).join('\n')}
</shortcuts>
`;

/** Accesos fijos de Android: abren enlaces `algramo://`, así que funcionan también con la app cerrada. */
module.exports = (config) => {
  config = withStringsXml(config, (mod) => {
    mod.modResults = AndroidConfig.Strings.setStringItem(
      SHORTCUTS.map(({ id, label }) => ({ $: { name: `shortcut_${id}` }, _: label })),
      mod.modResults,
    );
    return mod;
  });
  config = withAndroidManifest(config, (mod) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(mod.modResults);
    activity['meta-data'] = (activity['meta-data'] ?? []).filter((m) => m.$['android:name'] !== 'android.app.shortcuts');
    activity['meta-data'].push({ $: { 'android:name': 'android.app.shortcuts', 'android:resource': '@xml/shortcuts' } });
    return mod;
  });
  return withDangerousMod(config, [
    'android',
    (mod) => {
      const res = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res');
      fs.mkdirSync(path.join(res, 'xml'), { recursive: true });
      fs.mkdirSync(path.join(res, 'drawable'), { recursive: true });
      fs.writeFileSync(path.join(res, 'xml/shortcuts.xml'), shortcutsXml(mod.android.package));
      for (const s of SHORTCUTS) fs.writeFileSync(path.join(res, `drawable/shortcut_${s.id}.xml`), iconXml(s));
      return mod;
    },
  ]);
};
