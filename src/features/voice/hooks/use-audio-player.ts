'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

interface QueueItem {
  blobPromise: Promise<Blob | null>;
  generation: number;
}

export interface UseAudioPlayerOptions {
  onPlaybackStart?: () => void;
  onPlaybackEnd?: () => void;
}

export function useAudioPlayer(options: UseAudioPlayerOptions = {}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [outputLevel, setOutputLevel] = useState(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const currentSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const currentHtmlAudioRef = useRef<HTMLAudioElement | null>(null);
  const currentUrlRef = useRef<string | null>(null);
  const queueRef = useRef<QueueItem[]>([]);
  const processingRef = useRef(false);
  const generationRef = useRef(0);
  const mutedRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const callbacksRef = useRef(options);

  useEffect(() => {
    callbacksRef.current = options;
  }, [options]);

  const stopMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setOutputLevel(0);
  }, []);

  const ensureAudioContext = useCallback(async (): Promise<AudioContext> => {
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.connect(ctx.destination);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
    }
    if (audioCtxRef.current.state === 'suspended') {
      await audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  }, []);

  const startMeter = useCallback(() => {
    const analyser = analyserRef.current;
    if (!analyser) return;
    const data = new Uint8Array(analyser.frequencyBinCount);

    const tick = () => {
      if (!processingRef.current) {
        setOutputLevel(0);
        return;
      }
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = ((data[i] ?? 128) - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / data.length);
      setOutputLevel(Math.min(1, rms * 3.5));
      rafRef.current = requestAnimationFrame(tick);
    };

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const stopCurrentAudio = useCallback(() => {
    if (currentSourceRef.current) {
      try {
        currentSourceRef.current.stop();
        currentSourceRef.current.disconnect();
      } catch {
        // Ignore already-stopped source.
      }
      currentSourceRef.current = null;
    }
    if (currentHtmlAudioRef.current) {
      try {
        currentHtmlAudioRef.current.pause();
        currentHtmlAudioRef.current.src = '';
      } catch {
        // Ignore cleanup errors.
      }
      currentHtmlAudioRef.current = null;
    }
    if (currentUrlRef.current) {
      URL.revokeObjectURL(currentUrlRef.current);
      currentUrlRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    generationRef.current += 1;
    queueRef.current = [];
    processingRef.current = false;
    stopCurrentAudio();
    stopMeter();
    setIsPlaying(false);
  }, [stopCurrentAudio, stopMeter]);

  const playSingleBlob = useCallback(
    async (blob: Blob, gen: number): Promise<void> => {
      if (gen !== generationRef.current) return;
      if (mutedRef.current) return;

      try {
        const ctx = await ensureAudioContext();
        const arrayBuf = await blob.arrayBuffer();
        if (gen !== generationRef.current) return;

        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        if (gen !== generationRef.current) return;

        await new Promise<void>((resolve) => {
          const source = ctx.createBufferSource();
          source.buffer = decoded;
          if (analyserRef.current) {
            source.connect(analyserRef.current);
          } else {
            source.connect(ctx.destination);
          }
          currentSourceRef.current = source;
          source.addEventListener(
            'ended',
            () => {
              if (currentSourceRef.current === source) {
                currentSourceRef.current = null;
              }
              resolve();
            },
            { once: true }
          );
          source.start(0);
        });
      } catch {
        // Fallback to HTMLAudioElement if decodeAudioData fails on a stream chunk.
        if (gen !== generationRef.current || mutedRef.current) return;
        await new Promise<void>((resolve) => {
          const url = URL.createObjectURL(blob);
          currentUrlRef.current = url;
          const audio = new Audio(url);
          currentHtmlAudioRef.current = audio;
          audio.addEventListener(
            'ended',
            () => {
              if (currentUrlRef.current === url) {
                URL.revokeObjectURL(url);
                currentUrlRef.current = null;
              }
              resolve();
            },
            { once: true }
          );
          audio.addEventListener('error', () => resolve(), { once: true });
          void audio.play().catch(() => resolve());
        });
      }
    },
    [ensureAudioContext]
  );

  const drainQueue = useCallback(async () => {
    if (processingRef.current) return;
    processingRef.current = true;
    const myGen = generationRef.current;
    let notifiedStart = false;

    try {
      while (queueRef.current.length > 0 && myGen === generationRef.current) {
        const next = queueRef.current.shift();
        if (!next || next.generation !== generationRef.current) continue;
        const blob = await next.blobPromise;
        if (!blob || myGen !== generationRef.current) continue;

        if (!notifiedStart) {
          notifiedStart = true;
          setIsPlaying(true);
          startMeter();
          callbacksRef.current.onPlaybackStart?.();
        }
        await playSingleBlob(blob, myGen);
      }
    } finally {
      if (myGen === generationRef.current) {
        processingRef.current = false;
        stopMeter();
        setIsPlaying(false);
        if (notifiedStart) {
          callbacksRef.current.onPlaybackEnd?.();
        }
      }
    }
  }, [playSingleBlob, startMeter, stopMeter]);

  /** Enqueues a prefetched audio Blob promise so the next sentence downloads while current plays. */
  const enqueue = useCallback(
    (blobPromise: Promise<Blob | null>): Promise<void> => {
      const gen = generationRef.current;
      queueRef.current.push({ blobPromise, generation: gen });
      return drainQueue();
    },
    [drainQueue]
  );

  const toggleMute = useCallback(
    (next?: boolean) => {
      setIsMuted((prev) => {
        const value = typeof next === 'boolean' ? next : !prev;
        mutedRef.current = value;
        if (value) {
          stopCurrentAudio();
        }
        return value;
      });
    },
    [stopCurrentAudio]
  );

  const unlock = useCallback(async () => {
    try {
      await ensureAudioContext();
    } catch {
      // Ignore if AudioContext is unavailable.
    }
  }, [ensureAudioContext]);

  useEffect(() => {
    return () => {
      stop();
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close();
      }
    };
  }, [stop]);

  return {
    isPlaying,
    isMuted,
    outputLevel,
    enqueue,
    stop,
    toggleMute,
    unlock
  };
}
