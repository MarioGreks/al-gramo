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

async function load() {
  if (loaded) return;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw !== null) {
      beep = raw === '1';
      emit();
    }
  } catch {
    // Sin almacenamiento se queda el valor por defecto (activado).
  }
}

/** Valor actual de la preferencia, para código que no es un componente. */
export function isBeepEnabled(): boolean {
  return beep;
}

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
