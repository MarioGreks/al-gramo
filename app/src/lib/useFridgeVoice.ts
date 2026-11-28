import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from 'expo-audio';
import { File } from 'expo-file-system';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';

import { dialog } from '@/components/dialog/dialogBus';
import { identifyFridgeAudio, type PhotoMatch } from '@/lib/data/photo';
import { confirmPrivacy } from '@/lib/useFridgePhoto';

/** Duración máxima de la grabación; al llegar, se corta sola. */
export const MAX_VOICE_SECONDS = 60;
const MIN_VOICE_MS = 800;
// El límite de la función es 1,5 MB en base64; se corta antes para dar un mensaje claro.
const MAX_BASE64 = 1_400_000;

/** Voz en AAC mono a 16 kHz y 32 kbps (≈ 240 KB por minuto) en .m4a, que Gemini entiende en iOS y Android. */
const VOICE_OPTIONS: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  extension: '.m4a',
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 32000,
  isMeteringEnabled: true,
  android: { extension: '.m4a', outputFormat: 'mpeg4', audioEncoder: 'aac' },
};

/** idle: nada abierto; ready/recording: hoja de grabar; analyzing/done/error: revisión. */
export type VoicePhase = 'idle' | 'ready' | 'recording' | 'analyzing' | 'done' | 'error';

/** Nivel de voz 0..1 a partir de decibelios (-60 dB o menos es silencio). */
function toLevel(db: number | undefined): number {
  if (typeof db !== 'number' || !Number.isFinite(db)) return 0;
  return Math.min(1, Math.max(0, (db + 60) / 60));
}

/** Devuelve el modo de audio de reproducción para que el bip de Pucherito siga sonando. */
async function restorePlaybackMode() {
  try {
    await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
  } catch (e) {
    console.warn('No se pudo restaurar el audio', e);
  }
}

/**
 * "Decirlo": aviso de privacidad, permiso del micrófono, grabación (máx. 60 s) y
 * reconocimiento con la Edge Function. Toda la lógica de voz vive aquí; la UI solo pinta.
 */
export function useFridgeVoice() {
  const [phase, setPhase] = useState<VoicePhase>('idle');
  const [matches, setMatches] = useState<PhotoMatch[]>([]);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const recorder = useAudioRecorder(VOICE_OPTIONS);
  const state = useAudioRecorderState(recorder, 120);
  const run = useRef(0);
  const phaseRef = useRef<VoicePhase>('idle');
  const preparing = useRef<Promise<void> | null>(null);
  const stopWanted = useRef(false);
  const autoStop = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopRef = useRef<() => Promise<void>>(async () => {});

  const go = useCallback((next: VoicePhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  /** Corta la grabación en curso (si la hay) sin enviar nada. */
  const abort = useCallback(async () => {
    if (autoStop.current) clearTimeout(autoStop.current);
    try {
      await preparing.current;
      if (recorder.isRecording) await recorder.stop();
    } catch {
      // Ya estaba parada.
    }
    await restorePlaybackMode();
  }, [recorder]);

  const reset = useCallback(() => {
    run.current += 1;
    stopWanted.current = true;
    void abort();
    go('idle');
    setMatches([]);
    setTranscript('');
    setError(null);
    setHint(null);
  }, [abort, go]);

  /** Aviso de privacidad y permiso; abre la hoja de grabar. */
  const open = useCallback(async () => {
    if (!(await confirmPrivacy('audio'))) return;
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        void dialog
          .confirm({
            title: 'Falta el permiso del micrófono',
            message: 'Actívalo en los ajustes del móvil para poder decir lo que tienes.',
            confirmText: 'Abrir ajustes',
            cancelText: 'Ahora no',
            mood: 'worried',
          })
          .then((goSettings) => {
            if (goSettings) void Linking.openSettings();
          });
        return;
      }
    } catch {
      setError('No se pudo pedir el permiso del micrófono.');
      go('error');
      return;
    }
    run.current += 1;
    setMatches([]);
    setTranscript('');
    setError(null);
    setHint(null);
    go('ready');
  }, [go]);

  /** Empieza a grabar (al pulsar el botón). */
  const startRecording = useCallback(async () => {
    if (phaseRef.current !== 'ready') return;
    stopWanted.current = false;
    setHint(null);
    go('recording');
    const job = (async () => {
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      if (stopWanted.current) return;
      recorder.record({ forDuration: MAX_VOICE_SECONDS });
      // Corte automático a los 60 s (forDuration ya para el micrófono; esto cierra el flujo).
      autoStop.current = setTimeout(() => void stopRef.current(), MAX_VOICE_SECONDS * 1000 + 300);
    })();
    preparing.current = job;
    try {
      await job;
    } catch {
      await restorePlaybackMode();
      setHint('No se pudo empezar a grabar. Inténtalo de nuevo.');
      go('ready');
    }
  }, [go, recorder]);

  /** Para la grabación (al soltar o al tocar de nuevo) y la envía a reconocer. */
  const stopRecording = useCallback(async () => {
    if (phaseRef.current !== 'recording') return;
    stopWanted.current = true;
    if (autoStop.current) clearTimeout(autoStop.current);
    const id = run.current;
    try {
      await preparing.current;
      if (phaseRef.current !== 'recording') return;
      const ms = recorder.currentTime * 1000;
      if (recorder.isRecording) await recorder.stop();
      await restorePlaybackMode();
      const uri = recorder.uri;
      if (ms < MIN_VOICE_MS || !uri) {
        setHint('Ha sido muy corto. Mantén pulsado mientras hablas.');
        go('ready');
        return;
      }
      go('analyzing');
      const file = new File(uri);
      const base64 = await file.base64();
      try {
        file.delete();
      } catch {
        // El sistema limpia la caché igualmente.
      }
      if (base64.length > MAX_BASE64) throw new Error('El audio es demasiado largo. Prueba con una frase más corta.');
      const found = await identifyFridgeAudio(base64, 'audio/mp4');
      if (id !== run.current) return;
      setMatches(found.matches);
      setTranscript(found.transcript);
      go('done');
    } catch (e) {
      await restorePlaybackMode();
      if (id !== run.current) return;
      setError(e instanceof Error ? e.message : 'No se pudo entender el audio. Inténtalo de nuevo.');
      go('error');
    }
  }, [go, recorder]);

  const seconds = Math.floor(state.durationMillis / 1000);
  useEffect(() => {
    stopRef.current = stopRecording;
  }, [stopRecording]);

  // Si se sale de la pantalla grabando, se corta.
  useEffect(
    () => () => {
      if (phaseRef.current === 'recording') {
        run.current += 1;
        void abort();
      }
    },
    [abort],
  );

  return {
    phase,
    matches,
    transcript,
    error,
    hint,
    seconds: phase === 'recording' ? Math.min(seconds, MAX_VOICE_SECONDS) : 0,
    level: phase === 'recording' ? toLevel(state.metering) : 0,
    open,
    startRecording,
    stopRecording,
    reset,
  };
}
