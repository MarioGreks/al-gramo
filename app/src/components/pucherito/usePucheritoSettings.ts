import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useSyncExternalStore } from 'react';

const KEY = 'pucherito.bip';

// Almacén compartido: el interruptor de Casa y el habla de Pucherito ven siempre el mismo valor.
let beep = true;
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

let started = false;

async function load() {
  if (started) return;
  started = true;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw !== null) beep = raw === '1';
  } catch {
    // Sin almacenamiento se queda el valor por defecto (activado).
  } finally {
    // Solo ahora se sabe la preferencia real.
    loaded = true;
    emit();
  }
}

/** Valor actual de la preferencia, para código que no es un componente. */
export function isBeepEnabled(): boolean {
  // Hasta haber leído la preferencia guardada, silencio: así nunca suena si se dejó quitado.
  return loaded && beep;
}

// Se lee la preferencia en cuanto se carga este módulo (al arrancar la app),
// no cuando se abre la pantalla Casa.
void load();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Preferencia «Bip al hablar» (activada por defecto), guardada en el móvil. */
export function usePucheritoSettings() {
  const value = useSyncExternalStore(subscribe, () => beep, () => true);

  useEffect(() => {
    void load();
  }, []);

  const setBeep = useCallback((next: boolean) => {
    beep = next;
    loaded = true;
    emit();
    AsyncStorage.setItem(KEY, next ? '1' : '0').catch(() => {});
  }, []);

  return { beep: value, setBeep };
}
