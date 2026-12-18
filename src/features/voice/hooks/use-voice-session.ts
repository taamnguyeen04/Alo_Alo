'use client';

import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  createInitialVoiceContext,
  isHallucinatedTranscript,
  voiceReducer
} from '../engine/machine';
import type {
  AssistantReply,
  RoomCommandKind,
  RoomController,
  TimerEventKind,
  TranscriptItem,
  TurnLatency
} from '../engine/types';
import { computeTurnMetrics, type TimedWord } from '../lib/metrics';
import { SentenceStreamBuffer, splitSentences } from '../lib/sentence-split';
import { encodeWAV } from '../lib/wav';
import { useAudioPlayer } from './use-audio-player';
import { useMicLevel } from './use-mic-level';
import { concatLongTurnSegments, useVad } from './use-vad';

export interface UseVoiceSessionOptions {
  controller: RoomController;
  room: 'chill' | 'interview' | 'ielts' | 'echo';
  headphones?: boolean;
  positiveSpeechThreshold?: number;
  redemptionMs?: number;
  deviceId?: string;
  withTimestamps?: boolean;
  ttsVoice?: string;
  ttsSpeed?: number;
  proactiveIdleMinutes?: number;
  onUiUpdate?: (ui: Record<string, unknown>) => void;
  onSessionFinished?: (result: { sessionId: string }) => void;
}

function makeId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatVoiceError(err: unknown, fallback: string): string {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'Mất kết nối mạng. Hãy kiểm tra Wi-Fi/Ethernet rồi bấm Retry để tiếp tục phiên nói.';
  }
  if (err instanceof TypeError && /fetch|network/i.test(err.message)) {
    return 'Không kết nối được tới server hoặc OpenRouter. Kiểm tra mạng rồi bấm Retry.';
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

async function fetchTtsAudio(
  text: string,
  opts?: { voice?: string; speed?: number; cacheKey?: string; signal?: AbortSignal }
): Promise<Blob | null> {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const res = await fetch('/api/voice/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: trimmed.slice(0, 1000),
      voice: opts?.voice,
      speed: opts?.speed,
      cacheKey: opts?.cacheKey
    }),
    signal: opts?.signal
  });
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.error?.message || `TTS failed (${res.status})`);
  }
  return res.blob();
}

export function useVoiceSession(options: UseVoiceSessionOptions) {
  const [machine, dispatch] = useReducer(
    voiceReducer,
    options.headphones ?? false,
    createInitialVoiceContext
  );
  const [transcript, setTranscript] = useState<TranscriptItem[]>([]);
  const [liveCaption, setLiveCaption] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [estimatedCostUsd, setEstimatedCostUsd] = useState(0);
  const [latencies, setLatencies] = useState<TurnLatency[]>([]);
  const [timerRemainingMs, setTimerRemainingMs] = useState<number | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const stateRef = useRef(machine);
  const optionsRef = useRef(options);
  const abortRef = useRef<AbortController | null>(null);
  const longTurnSegmentsRef = useRef<Array<{ audio: Float32Array; endedAt: number }>>([]);
  const bargeInTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const proactiveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const pendingEndRef = useRef(false);
  const holdThinkingRef = useRef(false);
  const vadStartRef = useRef<() => Promise<void>>(async () => {});
  const vadPauseRef = useRef<() => Promise<void>>(async () => {});
  const vadStopHardRef = useRef<() => Promise<void>>(async () => {});
  const handleReplyRef = useRef<
    (reply: AssistantReply, timing?: { sttMs: number; llmMs: number }) => Promise<void>
  >(async () => {});
  const commitLongTurnRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    stateRef.current = machine;
  }, [machine]);

  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  const micMeter = useMicLevel();

  const clearCountdown = useCallback(() => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setTimerRemainingMs(null);
  }, []);

  const clearProactiveTimer = useCallback(() => {
    if (proactiveTimerRef.current) {
      clearTimeout(proactiveTimerRef.current);
      proactiveTimerRef.current = null;
    }
  }, []);

  const audioPlayer = useAudioPlayer({
    onPlaybackStart: () => {
      dispatch({ type: 'TTS_STARTED' });
      if (!stateRef.current.headphones) {
        void vadPauseRef.current();
      }
    },
    onPlaybackEnd: () => {
      if (pendingEndRef.current) {
        pendingEndRef.current = false;
        dispatch({ type: 'END' });
        void vadStopHardRef.current();
        return;
      }
      dispatch({ type: 'TTS_ENDED' });
      if (stateRef.current.listenMode !== 'none' && !isBusy) {
        void vadStartRef.current();
      }
    }
  });

  const scheduleProactiveIdle = useCallback(() => {
    clearProactiveTimer();
    const mins = optionsRef.current.proactiveIdleMinutes ?? 0;
    if (mins <= 0 || !optionsRef.current.controller.onProactiveIdle) return;
    proactiveTimerRef.current = setTimeout(async () => {
      if (stateRef.current.state !== 'listening' || isBusy) return;
      try {
        const reply = await optionsRef.current.controller.onProactiveIdle?.();
        if (reply) {
          await handleReplyRef.current(reply, { sttMs: 0, llmMs: 0 });
        }
      } catch {
        // Ignore proactive idle error silently.
      }
    }, mins * 60_000);
  }, [clearProactiveTimer, isBusy]);

  const startCountdown = useCallback(
    (durationMs: number, eventKind: TimerEventKind) => {
      clearCountdown();
      const targetAt = Date.now() + durationMs;
      setTimerRemainingMs(durationMs);

      countdownTimerRef.current = setInterval(() => {
        const left = Math.max(0, targetAt - Date.now());
        setTimerRemainingMs(left);
        if (left <= 0) {
          clearCountdown();
          if (eventKind === 'speak-ended' && stateRef.current.listenMode === 'long-turn') {
            void commitLongTurnRef.current();
          } else if (optionsRef.current.controller.onTimer) {
            void (async () => {
              try {
                const t0 = performance.now();
                const reply = await optionsRef.current.controller.onTimer?.(eventKind);
                if (reply) {
                  await handleReplyRef.current(reply, {
                    sttMs: 0,
                    llmMs: Math.round(performance.now() - t0)
                  });
                }
              } catch (err) {
                const msg = err instanceof Error ? err.message : 'Timer event failed';
                dispatch({ type: 'ERROR', message: msg });
                toast.error(msg);
              }
            })();
          }
        }
      }, 250);
    },
    [clearCountdown]
  );

  const handleAssistantReply = useCallback(
    async (reply: AssistantReply, timing?: { sttMs: number; llmMs: number }) => {
      if (reply.ui) {
        optionsRef.current.onUiUpdate?.(reply.ui);
      }

      const assistantId = makeId();
      const ttsStart = performance.now();
      let firstTtsMs: number | null = null;
      const ac = new AbortController();
      abortRef.current = ac;

      pendingEndRef.current = Boolean(reply.endSession);

      const enqueueSentence = (sentence: string, cacheKey?: string) => {
        const promise = fetchTtsAudio(sentence, {
          voice: optionsRef.current.ttsVoice,
          speed: reply.ttsSpeed ?? optionsRef.current.ttsSpeed,
          cacheKey,
          signal: ac.signal
        })
          .then((blob) => {
            if (firstTtsMs === null) {
              firstTtsMs = Math.round(performance.now() - ttsStart);
            }
            return blob;
          })
          .catch((err) => {
            if (ac.signal.aborted) return null;
            throw err;
          });
        return audioPlayer.enqueue(promise);
      };

      const isStream = typeof reply.text !== 'string';
      let fullText = '';

      if (!isStream) {
        fullText = (reply.text as string).trim();
        setLiveCaption(fullText);
        if (fullText) {
          setTranscript((prev) => [
            ...prev,
            { id: assistantId, role: 'assistant', text: fullText, createdAt: Date.now() }
          ]);
        }

        const sentences = splitSentences(fullText);
        const hasAudio = sentences.length > 0 && !audioPlayer.isMuted;
        dispatch({
          type: 'REPLY_READY',
          listenMode: reply.listenMode,
          hasAudio,
          endSession: reply.endSession
        });

        if (hasAudio) {
          if (!stateRef.current.headphones) {
            await vadPauseRef.current();
          }
          // Single cache key applies when whole utterance is a fixed examiner line
          if (reply.ttsCacheKey && fullText.length <= 1000) {
            await enqueueSentence(fullText, reply.ttsCacheKey);
          } else {
            const promises = sentences.map((s) => enqueueSentence(s));
            await Promise.all(promises);
          }
        } else if (reply.endSession) {
          dispatch({ type: 'END' });
          await vadStopHardRef.current();
        } else if (reply.listenMode !== 'none') {
          await vadStartRef.current();
        }
      } else {
        // Streaming text reply -> split sentences incrementally and prefetch TTS per sentence!
        setTranscript((prev) => [
          ...prev,
          { id: assistantId, role: 'assistant', text: '', createdAt: Date.now() }
        ]);
        dispatch({
          type: 'REPLY_READY',
          listenMode: reply.listenMode,
          hasAudio: !audioPlayer.isMuted,
          endSession: reply.endSession
        });

        if (!stateRef.current.headphones && !audioPlayer.isMuted) {
          await vadPauseRef.current();
        }

        const splitter = new SentenceStreamBuffer();
        const playTasks: Promise<void>[] = [];

        for await (const chunk of reply.text as AsyncIterable<string>) {
          if (ac.signal.aborted) break;
          fullText += chunk;
          setLiveCaption(fullText);
          setTranscript((prev) =>
            prev.map((item) => (item.id === assistantId ? { ...item, text: fullText } : item))
          );

          if (!audioPlayer.isMuted) {
            const ready = splitter.push(chunk);
            for (const sentence of ready) {
              playTasks.push(enqueueSentence(sentence));
            }
          }
        }

        if (!ac.signal.aborted && !audioPlayer.isMuted) {
          for (const tail of splitter.flush()) {
            playTasks.push(enqueueSentence(tail));
          }
        }

        if (playTasks.length > 0) {
          await Promise.all(playTasks);
        } else {
          dispatch({ type: 'TTS_ENDED' });
          if (reply.listenMode !== 'none' && !reply.endSession) {
            await vadStartRef.current();
          }
        }
      }

      if (timing) {
        const ttsMs = firstTtsMs ?? Math.round(performance.now() - ttsStart);
        setLatencies((prev) =>
          [
            ...prev,
            {
              sttMs: timing.sttMs,
              llmMs: timing.llmMs,
              ttsMs,
              totalMs: timing.sttMs + timing.llmMs + ttsMs,
              at: Date.now()
            }
          ].slice(-10)
        );
      }

      // Start countdown timer if reply requested one (e.g. IELTS Part 2 prep/speak)
      if (reply.timerMs && reply.timerMs > 0) {
        const eventKind: TimerEventKind =
          reply.listenMode === 'none' ? 'prep-ended' : 'speak-ended';
        startCountdown(reply.timerMs, eventKind);
      }

      if (reply.listenMode === 'turn' && !reply.endSession) {
        scheduleProactiveIdle();
      }
    },
    [audioPlayer, scheduleProactiveIdle, startCountdown]
  );

  useEffect(() => {
    handleReplyRef.current = handleAssistantReply;
  }, [handleAssistantReply]);

  const submitUserText = useCallback(
    async (
      rawText: string,
      opts?: { speechMs?: number; words?: TimedWord[]; audio?: Blob; sttMs?: number }
    ) => {
      clearProactiveTimer();
      const text = rawText.trim();
      if (isHallucinatedTranscript(text)) {
        dispatch({ type: 'STT_EMPTY' });
        if (stateRef.current.listenMode !== 'none') {
          void vadStartRef.current();
        }
        return;
      }

      dispatch({ type: 'STT_DONE', text });
      const metrics = computeTurnMetrics(text, opts?.speechMs ?? 0, opts?.words);
      setLiveCaption(text);
      setTranscript((prev) => [
        ...prev,
        { id: makeId(), role: 'user', text, metrics, createdAt: Date.now() }
      ]);

      const llmStart = performance.now();
      try {
        const reply = await optionsRef.current.controller.onUserTurn({
          text,
          audio: opts?.audio,
          metrics
        });
        const llmMs = Math.round(performance.now() - llmStart);
        await handleAssistantReply(reply, { sttMs: opts?.sttMs ?? 0, llmMs });
      } catch (err) {
        const msg = formatVoiceError(err, 'Không nhận được phản hồi từ AI.');
        dispatch({ type: 'ERROR', message: msg });
        toast.error(msg);
      }
    },
    [clearProactiveTimer, handleAssistantReply]
  );

  const transcribeAndSubmitAudio = useCallback(
    async (samples: Float32Array, speechMs: number) => {
      if (samples.length === 0) {
        dispatch({ type: 'STT_EMPTY' });
        return;
      }

      const wav = encodeWAV(samples, 16000);
      const form = new FormData();
      form.append('file', new File([wav], 'turn.wav', { type: 'audio/wav' }));
      form.append('withTimestamps', optionsRef.current.withTimestamps ? '1' : '0');

      const sttStart = performance.now();
      try {
        const res = await fetch('/api/voice/stt', { method: 'POST', body: form });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error?.message || `STT failed (${res.status})`);
        }
        const sttMs = Math.round(performance.now() - sttStart);
        if (typeof data.costUsd === 'number' && data.costUsd > 0) {
          setEstimatedCostUsd((prev) => prev + data.costUsd);
        }
        await submitUserText(String(data.text ?? ''), {
          speechMs,
          words: data.words as TimedWord[] | undefined,
          audio: wav,
          sttMs
        });
      } catch (err) {
        const msg = formatVoiceError(err, 'Lỗi chuyển giọng nói thành văn bản.');
        dispatch({ type: 'ERROR', message: msg });
        toast.error(msg);
      }
    },
    [submitUserText]
  );

  const commitLongTurn = useCallback(async () => {
    clearCountdown();
    dispatch({ type: 'LONG_TURN_COMMIT' });
    await vadPauseRef.current();
    const segments = longTurnSegmentsRef.current;
    longTurnSegmentsRef.current = [];
    const { audio, totalMs } = concatLongTurnSegments(segments);

    if (audio.length === 0) {
      // User was silent during long-turn; still notify timer/controller with empty turn
      if (optionsRef.current.controller.onTimer) {
        const reply = await optionsRef.current.controller.onTimer('speak-ended');
        await handleAssistantReply(reply, { sttMs: 0, llmMs: 0 });
      } else {
        dispatch({ type: 'STT_EMPTY' });
      }
      return;
    }

    await transcribeAndSubmitAudio(audio, totalMs);
  }, [clearCountdown, handleAssistantReply, transcribeAndSubmitAudio]);

  useEffect(() => {
    commitLongTurnRef.current = commitLongTurn;
  }, [commitLongTurn]);

  const vad = useVad({
    positiveSpeechThreshold: options.positiveSpeechThreshold ?? 0.5,
    redemptionMs: options.redemptionMs ?? 900,
    deviceId: options.deviceId,
    onStreamReady: (stream) => micMeter.attach(stream),
    onStreamStopped: () => micMeter.detach(),
    onSpeechStart: () => {
      const current = stateRef.current;
      if (current.state === 'speaking' && current.headphones) {
        // Require > 300 ms sustained speech before interrupting AI (barge-in)
        if (bargeInTimerRef.current) clearTimeout(bargeInTimerRef.current);
        bargeInTimerRef.current = setTimeout(() => {
          if (stateRef.current.state === 'speaking' && stateRef.current.headphones) {
            abortRef.current?.abort();
            audioPlayer.stop();
            dispatch({ type: 'BARGE_IN' });
          }
        }, 300);
        return;
      }
      if (current.state === 'listening' && current.listenMode !== 'none') {
        clearProactiveTimer();
        dispatch({ type: 'VAD_SPEECH_START' });
        setLiveCaption('Listening...');
      }
    },
    onVADMisfire: () => {
      if (bargeInTimerRef.current) {
        clearTimeout(bargeInTimerRef.current);
        bargeInTimerRef.current = null;
      }
      if (stateRef.current.state === 'userSpeaking') {
        dispatch({ type: 'READY', listenMode: stateRef.current.listenMode });
      }
    },
    onSpeechEnd: (audio, speechMs) => {
      if (bargeInTimerRef.current) {
        clearTimeout(bargeInTimerRef.current);
        bargeInTimerRef.current = null;
      }
      const current = stateRef.current;
      if (
        current.state === 'paused' ||
        current.state === 'ended' ||
        current.listenMode === 'none'
      ) {
        return;
      }
      if (current.listenMode === 'long-turn' || holdThinkingRef.current) {
        longTurnSegmentsRef.current.push({ audio, endedAt: Date.now() });
        dispatch({ type: 'LONG_TURN_SEGMENT' });
        return;
      }
      dispatch({ type: 'VAD_SPEECH_END' });
      void vadPauseRef.current();
      void transcribeAndSubmitAudio(audio, speechMs);
    }
  });

  useEffect(() => {
    vadStartRef.current = vad.start;
    vadPauseRef.current = vad.pause;
    vadStopHardRef.current = vad.stopMicHard;
  }, [vad.pause, vad.start, vad.stopMicHard]);

  // Session elapsed seconds ticker
  useEffect(() => {
    if (machine.state === 'idle' || machine.state === 'ended' || machine.state === 'paused') {
      return;
    }
    if (!startedAtRef.current) startedAtRef.current = Date.now();
    const id = setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [machine.state]);

  const start = useCallback(async () => {
    dispatch({ type: 'START' });
    setTranscript([]);
    setElapsedSec(0);
    setEstimatedCostUsd(0);
    setLatencies([]);
    setLiveCaption('Starting session...');
    longTurnSegmentsRef.current = [];
    startedAtRef.current = Date.now();

    try {
      await audioPlayer.unlock();
      // Pre-initialize VAD inside user click gesture so mic permission & AudioContext are granted
      await vad.start();
      await vad.pause();

      const t0 = performance.now();
      const reply = await optionsRef.current.controller.start();
      await handleAssistantReply(reply, { sttMs: 0, llmMs: Math.round(performance.now() - t0) });
    } catch (err) {
      const msg = formatVoiceError(err, 'Không thể bắt đầu phiên nói.');
      dispatch({ type: 'ERROR', message: msg });
      toast.error(msg);
    }
  }, [audioPlayer, handleAssistantReply, vad]);

  const pause = useCallback(async () => {
    clearProactiveTimer();
    abortRef.current?.abort();
    audioPlayer.stop();
    await vad.pause();
    dispatch({ type: 'PAUSE' });
  }, [audioPlayer, clearProactiveTimer, vad]);

  const resume = useCallback(async () => {
    setIsBusy(false);
    dispatch({ type: 'RESUME' });
    if (stateRef.current.listenMode !== 'none') {
      await vad.start();
      scheduleProactiveIdle();
    }
  }, [scheduleProactiveIdle, vad]);

  const setBusyMode = useCallback(
    async (busy: boolean) => {
      setIsBusy(busy);
      if (busy) {
        clearProactiveTimer();
        abortRef.current?.abort();
        audioPlayer.stop();
        await vad.stopMicHard();
        dispatch({ type: 'PAUSE' });
      } else {
        dispatch({ type: 'RESUME' });
        if (stateRef.current.listenMode !== 'none') {
          await vad.start();
          scheduleProactiveIdle();
        }
      }
    },
    [audioPlayer, clearProactiveTimer, scheduleProactiveIdle, vad]
  );

  const setHeadphones = useCallback((enabled: boolean) => {
    dispatch({ type: 'SET_HEADPHONES', enabled });
  }, []);

  const setThinkingHold = useCallback(
    async (holding: boolean) => {
      holdThinkingRef.current = holding;
      if (
        !holding &&
        longTurnSegmentsRef.current.length > 0 &&
        stateRef.current.listenMode === 'turn'
      ) {
        const segments = longTurnSegmentsRef.current;
        longTurnSegmentsRef.current = [];
        const { audio, totalMs } = concatLongTurnSegments(segments);
        dispatch({ type: 'VAD_SPEECH_END' });
        await vad.pause();
        await transcribeAndSubmitAudio(audio, totalMs);
      }
    },
    [transcribeAndSubmitAudio, vad]
  );

  const sendTextFallback = useCallback(
    async (text: string) => {
      if (!text.trim()) return;
      abortRef.current?.abort();
      audioPlayer.stop();
      await vad.pause();
      await submitUserText(text, { speechMs: Math.max(1000, text.split(/\s+/).length * 420) });
    },
    [audioPlayer, submitUserText, vad]
  );

  const sendCommand = useCallback(
    async (cmd: RoomCommandKind) => {
      if (!optionsRef.current.controller.onCommand) return;
      abortRef.current?.abort();
      audioPlayer.stop();
      await vad.pause();
      dispatch({ type: 'STT_DONE', text: `[command:${cmd}]` });
      try {
        const t0 = performance.now();
        const reply = await optionsRef.current.controller.onCommand(cmd);
        await handleAssistantReply(reply, { sttMs: 0, llmMs: Math.round(performance.now() - t0) });
      } catch (err) {
        const msg = formatVoiceError(err, `Command ${cmd} failed`);
        dispatch({ type: 'ERROR', message: msg });
        toast.error(msg);
      }
    },
    [audioPlayer, handleAssistantReply, vad]
  );

  const triggerTimerNow = useCallback(
    async (eventKind: TimerEventKind) => {
      clearCountdown();
      if (eventKind === 'speak-ended' && stateRef.current.listenMode === 'long-turn') {
        await commitLongTurn();
        return;
      }
      if (!optionsRef.current.controller.onTimer) return;
      try {
        const t0 = performance.now();
        const reply = await optionsRef.current.controller.onTimer(eventKind);
        await handleAssistantReply(reply, { sttMs: 0, llmMs: Math.round(performance.now() - t0) });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Timer trigger failed';
        dispatch({ type: 'ERROR', message: msg });
        toast.error(msg);
      }
    },
    [clearCountdown, commitLongTurn, handleAssistantReply]
  );

  const retry = useCallback(async () => {
    dispatch({ type: 'RETRY' });
    if (stateRef.current.listenMode !== 'none') {
      await vad.start();
    }
  }, [vad]);

  const end = useCallback(async () => {
    clearCountdown();
    clearProactiveTimer();
    abortRef.current?.abort();
    audioPlayer.stop();
    await vad.stopMicHard();
    dispatch({ type: 'END' });
    try {
      const result = await optionsRef.current.controller.finish();
      optionsRef.current.onSessionFinished?.(result);
      return result;
    } catch (err) {
      const msg = formatVoiceError(err, 'Lỗi khi kết thúc phiên.');
      toast.error(msg);
      return null;
    }
  }, [audioPlayer, clearCountdown, clearProactiveTimer, vad]);

  const activeVolume =
    machine.state === 'speaking'
      ? audioPlayer.outputLevel
      : machine.state === 'listening' || machine.state === 'userSpeaking'
        ? micMeter.level
        : 0;

  return {
    state: machine.state,
    listenMode: machine.listenMode,
    headphones: machine.headphones,
    error: machine.error || vad.errored,
    vadLoading: vad.loading,
    vadListening: vad.listening,
    isMuted: audioPlayer.isMuted,
    isBusy,
    volume: activeVolume,
    micLevel: micMeter.level,
    outputLevel: audioPlayer.outputLevel,
    transcript,
    liveCaption,
    elapsedSec,
    estimatedCostUsd,
    latencies,
    timerRemainingMs,
    longTurnSegments: machine.longTurnBufferedSegments,
    start,
    pause,
    resume,
    end,
    retry,
    toggleMute: audioPlayer.toggleMute,
    setBusyMode,
    setHeadphones,
    setThinkingHold,
    sendTextFallback,
    sendCommand,
    commitLongTurn,
    triggerTimerNow,
    updateVadOptions: vad.updateOptions
  };
}
