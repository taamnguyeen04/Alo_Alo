'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { MicVAD } from '@ricky0123/vad-web';

export interface UseVadOptions {
  positiveSpeechThreshold?: number;
  redemptionMs?: number;
  minSpeechMs?: number;
  deviceId?: string;
  onSpeechStart?: () => void;
  onSpeechRealStart?: () => void;
  onSpeechEnd?: (audio: Float32Array, speechMs: number) => void;
  onVADMisfire?: () => void;
  onStreamReady?: (stream: MediaStream) => void;
  onStreamStopped?: () => void;
}

const SAMPLE_RATE = 16000;

/** Merges multiple 16 kHz Float32Array segments with silent gaps corresponding to real wall-clock pauses. */
export function concatLongTurnSegments(segments: Array<{ audio: Float32Array; endedAt: number }>): {
  audio: Float32Array;
  totalMs: number;
} {
  if (segments.length === 0) {
    return { audio: new Float32Array(0), totalMs: 0 };
  }
  if (segments.length === 1) {
    const only = segments[0]!;
    return {
      audio: only.audio,
      totalMs: Math.round((only.audio.length / SAMPLE_RATE) * 1000)
    };
  }

  const pieces: Float32Array[] = [];
  let totalSamples = 0;

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]!;
    if (i > 0) {
      const prev = segments[i - 1]!;
      const segDurationMs = (seg.audio.length / SAMPLE_RATE) * 1000;
      const estimatedGapMs = Math.max(
        150,
        Math.min(4000, seg.endedAt - segDurationMs - prev.endedAt)
      );
      const silenceSamples = Math.round((estimatedGapMs / 1000) * SAMPLE_RATE);
      pieces.push(new Float32Array(silenceSamples));
      totalSamples += silenceSamples;
    }
    pieces.push(seg.audio);
    totalSamples += seg.audio.length;
  }

  const merged = new Float32Array(totalSamples);
  let offset = 0;
  for (const p of pieces) {
    merged.set(p, offset);
    offset += p.length;
  }

  return {
    audio: merged,
    totalMs: Math.round((totalSamples / SAMPLE_RATE) * 1000)
  };
}

export function useVad(options: UseVadOptions) {
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [errored, setErrored] = useState<string | null>(null);

  const vadRef = useRef<MicVAD | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const optionsRef = useRef(options);

  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  const stopStreamTracks = useCallback((stream: MediaStream | null) => {
    if (!stream) return;
    stream.getTracks().forEach((track) => track.stop());
    optionsRef.current.onStreamStopped?.();
  }, []);

  const acquireStream = useCallback(async (): Promise<MediaStream> => {
    const deviceId = optionsRef.current.deviceId;
    const constraints: MediaStreamConstraints = {
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        ...(deviceId ? { deviceId: { exact: deviceId } } : {})
      }
    };
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    streamRef.current = stream;
    optionsRef.current.onStreamReady?.(stream);
    return stream;
  }, []);

  const ensureInit = useCallback(async (): Promise<MicVAD> => {
    if (vadRef.current) return vadRef.current;
    setLoading(true);
    setErrored(null);
    try {
      const { MicVAD: MicVADClass } = await import('@ricky0123/vad-web');
      const threshold = optionsRef.current.positiveSpeechThreshold ?? 0.5;
      const negThreshold = Math.max(0.1, Number((threshold - 0.15).toFixed(2)));

      const vad = await MicVADClass.new({
        baseAssetPath: '/vad/',
        onnxWASMBasePath: '/vad/',
        model: 'v5',
        startOnLoad: false,
        positiveSpeechThreshold: threshold,
        negativeSpeechThreshold: negThreshold,
        redemptionMs: optionsRef.current.redemptionMs ?? 900,
        preSpeechPadMs: 280,
        minSpeechMs: optionsRef.current.minSpeechMs ?? 300,
        submitUserSpeechOnPause: false,
        getStream: () => acquireStream(),
        pauseStream: async (stream) => {
          stream.getAudioTracks().forEach((t) => {
            t.enabled = false;
          });
        },
        resumeStream: async (stream) => {
          const live = stream.getAudioTracks().some((t) => t.readyState === 'live');
          if (!live) {
            return acquireStream();
          }
          stream.getAudioTracks().forEach((t) => {
            t.enabled = true;
          });
          optionsRef.current.onStreamReady?.(stream);
          return stream;
        },
        onSpeechStart: () => {
          optionsRef.current.onSpeechStart?.();
        },
        onSpeechRealStart: () => {
          optionsRef.current.onSpeechRealStart?.();
        },
        onVADMisfire: () => {
          optionsRef.current.onVADMisfire?.();
        },
        onSpeechEnd: (audio) => {
          const speechMs = Math.round((audio.length / SAMPLE_RATE) * 1000);
          optionsRef.current.onSpeechEnd?.(audio, speechMs);
        }
      });

      vadRef.current = vad;
      return vad;
    } catch (err) {
      const msg =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Quyền micro bị từ chối. Hãy bấm biểu tượng khóa/micro trên thanh địa chỉ Chrome/Edge cho localhost để cho phép sử dụng micro.'
          : err instanceof DOMException && err.name === 'NotReadableError'
            ? 'Micro đang bị ứng dụng khác (Zoom, Discord, Meet...) chiếm dụng. Hãy đóng ứng dụng đó rồi thử lại.'
            : err instanceof DOMException && err.name === 'NotFoundError'
              ? 'Không tìm thấy micro. Kiểm tra lại thiết bị âm thanh trong Windows hoặc Settings → Mic & VAD.'
              : err instanceof Error
                ? err.message
                : 'Không thể khởi tạo Voice Activity Detection (VAD).';
      setErrored(msg);
      throw new Error(msg, { cause: err });
    } finally {
      setLoading(false);
    }
  }, [acquireStream]);

  const start = useCallback(async () => {
    const vad = await ensureInit();
    await vad.start();
    setListening(true);
  }, [ensureInit]);

  /** Soft pause (keeps stream ready for fast resume after AI finishes speaking). */
  const pause = useCallback(async () => {
    if (!vadRef.current) return;
    await vadRef.current.pause();
    setListening(false);
  }, []);

  /** Hard pause (stops actual MediaStream tracks so browser mic indicator turns off). */
  const stopMicHard = useCallback(async () => {
    if (vadRef.current) {
      await vadRef.current.pause();
    }
    stopStreamTracks(streamRef.current);
    streamRef.current = null;
    setListening(false);
  }, [stopStreamTracks]);

  const updateOptions = useCallback(
    (update: { positiveSpeechThreshold?: number; redemptionMs?: number; minSpeechMs?: number }) => {
      if (!vadRef.current) return;
      const next: Record<string, number> = {};
      if (update.positiveSpeechThreshold !== undefined) {
        next.positiveSpeechThreshold = update.positiveSpeechThreshold;
        next.negativeSpeechThreshold = Math.max(
          0.1,
          Number((update.positiveSpeechThreshold - 0.15).toFixed(2))
        );
      }
      if (update.redemptionMs !== undefined) next.redemptionMs = update.redemptionMs;
      if (update.minSpeechMs !== undefined) next.minSpeechMs = update.minSpeechMs;
      vadRef.current.setOptions(next);
    },
    []
  );

  const destroy = useCallback(async () => {
    if (vadRef.current) {
      await vadRef.current.destroy();
      vadRef.current = null;
    }
    stopStreamTracks(streamRef.current);
    streamRef.current = null;
    setListening(false);
  }, [stopStreamTracks]);

  useEffect(() => {
    return () => {
      void destroy();
    };
  }, [destroy]);

  return {
    loading,
    listening,
    errored,
    start,
    pause,
    stopMicHard,
    updateOptions,
    destroy
  };
}
