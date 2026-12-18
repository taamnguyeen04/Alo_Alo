'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Icons } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { settingsQueries } from '@/features/settings/api/queries';
import { invokeTauriCommand, isTauriRuntime } from '@/features/voice/hooks/use-tauri-bridge';
import { audioBlobToWav16k } from '@/features/voice/lib/wav';
import type { AnkiSprintCard } from '@/lib/anki/client';
import { cn } from '@/lib/utils';

export const ANKI_LAST_DONE_KEY = 'alo_anki_last_done_ms';
export const ANKI_SNOOZE_UNTIL_KEY = 'alo_anki_snooze_until_ms';

interface AnkiSprintRunnerProps {
  standalone?: boolean;
  autoStart?: boolean;
}

interface SpokenCheckResult {
  transcript: string;
  correct: boolean;
  feedback: string;
  betterSentence: string;
}

const EASE_BUTTONS = [
  { ease: 1 as const, key: '1', label: 'Again', variant: 'destructive' as const },
  { ease: 2 as const, key: '2', label: 'Hard', variant: 'outline' as const },
  { ease: 3 as const, key: '3', label: 'Good', variant: 'default' as const },
  { ease: 4 as const, key: '4', label: 'Easy', variant: 'secondary' as const }
];

export function AnkiSprintRunner({ standalone = false, autoStart = false }: AnkiSprintRunnerProps) {
  const { data: settings } = useQuery(settingsQueries.detail());
  const [phase, setPhase] = useState<'idle' | 'loading' | 'studying' | 'empty' | 'done' | 'error'>(
    autoStart ? 'loading' : 'idle'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deckName, setDeckName] = useState('');
  const [queue, setQueue] = useState<AnkiSprintCard[]>([]);
  const [totalTarget, setTotalTarget] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [againCount, setAgainCount] = useState(0);
  const [goodEasyCount, setGoodEasyCount] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [playingAudio, setPlayingAudio] = useState(false);
  const [startedAtMs, setStartedAtMs] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [snoozesUsed, setSnoozesUsed] = useState(0);

  // Optional spoken sentence drill on current card
  const [recording, setRecording] = useState(false);
  const [checkingSpeech, setCheckingSpeech] = useState(false);
  const [spokenResult, setSpokenResult] = useState<SpokenCheckResult | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const audioUrlRef = useRef<string | null>(null);
  const autoStartedRef = useRef(false);
  const syncedWarningShownRef = useRef(false);

  const strictMode = Boolean(settings?.['anki.strictMode']);
  const autoPlayAudio = settings?.['anki.autoPlayAudio'] ?? true;
  const currentCard = queue[0] ?? null;

  const playCardAudio = useCallback(async (card: AnkiSprintCard) => {
    try {
      const embeddedSound = card.frontSounds[0] ?? card.backSounds[0];
      let blob: Blob | null = null;

      if (embeddedSound) {
        const res = await fetch(`/api/anki/media?file=${encodeURIComponent(embeddedSound)}`);
        if (res.ok) {
          blob = await res.blob();
        }
      }

      if (!blob && card.primaryTerm) {
        const res = await fetch('/api/voice/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: card.primaryTerm,
            cacheKey: `anki-term-${card.primaryTerm.toLowerCase()}`
          })
        });
        if (res.ok) {
          blob = await res.blob();
        }
      }

      if (!blob) return;
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;
      const audio = new Audio(url);
      setPlayingAudio(true);
      audio.addEventListener('ended', () => setPlayingAudio(false), { once: true });
      await audio.play();
    } catch {
      setPlayingAudio(false);
    }
  }, []);

  const loadSprint = useCallback(async () => {
    setPhase('loading');
    setErrorMsg(null);
    setRevealed(false);
    setSpokenResult(null);
    setCompletedCount(0);
    setAgainCount(0);
    setGoodEasyCount(0);
    setElapsedSec(0);

    try {
      const res = await fetch('/api/anki/sprint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || `Không tải được thẻ Anki (${res.status})`);
      }
      const cards = (data.cards ?? []) as AnkiSprintCard[];
      setDeckName(String(data.deck ?? ''));
      if (cards.length === 0) {
        setQueue([]);
        setTotalTarget(0);
        setPhase('empty');
        return;
      }
      setQueue(cards);
      setTotalTarget(cards.length);
      setStartedAtMs(Date.now());
      setPhase('studying');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể kết nối tới AnkiConnect.';
      setErrorMsg(msg);
      setPhase('error');
    }
  }, []);

  // Auto-launch sprint when opened via /anki-sprint (Tauri scheduled pop-up)
  useEffect(() => {
    if (!autoStart || autoStartedRef.current) return;
    const timer = setTimeout(() => {
      if (autoStartedRef.current) return;
      autoStartedRef.current = true;
      void loadSprint();
    }, 0);
    return () => clearTimeout(timer);
  }, [autoStart, loadSprint]);

  // Auto-play pronunciation on each new card when enabled
  useEffect(() => {
    if (phase !== 'studying' || !currentCard || !autoPlayAudio) return;
    const timer = setTimeout(() => {
      void playCardAudio(currentCard);
    }, 0);
    return () => clearTimeout(timer);
  }, [autoPlayAudio, currentCard, phase, playCardAudio]);

  // Clean up object URL on unmount
  useEffect(() => {
    return () => {
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, []);

  const finishSprint = useCallback(
    async (elapsedOverride?: number) => {
      const now = Date.now();
      if (typeof window !== 'undefined') {
        localStorage.setItem(ANKI_LAST_DONE_KEY, String(now));
        localStorage.removeItem(ANKI_SNOOZE_UNTIL_KEY);
      }
      if (elapsedOverride !== undefined) {
        setElapsedSec(elapsedOverride);
      } else if (startedAtMs > 0) {
        setElapsedSec(Math.max(1, Math.round((now - startedAtMs) / 1000)));
      }
      setPhase('done');
    },
    [startedAtMs]
  );

  const handleAnswer = useCallback(
    async (ease: 1 | 2 | 3 | 4) => {
      if (!currentCard || submitting) return;
      setSubmitting(true);
      try {
        const res = await fetch('/api/anki/answer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cardId: currentCard.cardId, ease })
        });
        const data = await res.json().catch(() => ({}));
        if (data?.warning && !syncedWarningShownRef.current) {
          syncedWarningShownRef.current = true;
          toast.warning(String(data.warning));
        }
      } catch {
        // Keep sprint flowing even if a single sync call blips.
      } finally {
        setSubmitting(false);
      }

      setRevealed(false);
      setSpokenResult(null);

      if (ease === 1) {
        // Again: re-queue card near the end of the sprint so you truly master it
        setAgainCount((n) => n + 1);
        setQueue((prev) => {
          const [head, ...rest] = prev;
          if (!head) return rest;
          const insertAt = Math.min(rest.length, 4);
          return [...rest.slice(0, insertAt), head, ...rest.slice(insertAt)];
        });
        return;
      }

      if (ease >= 3) {
        setGoodEasyCount((n) => n + 1);
      }

      const nextCompleted = completedCount + 1;
      setCompletedCount(nextCompleted);

      setQueue((prev) => {
        const rest = prev.slice(1);
        if (rest.length === 0) {
          void finishSprint(
            startedAtMs > 0 ? Math.max(1, Math.round((Date.now() - startedAtMs) / 1000)) : 1
          );
        }
        return rest;
      });
    },
    [completedCount, currentCard, finishSprint, startedAtMs, submitting]
  );

  // Fast Anki keyboard controls: Space flip, 1/2/3/4 answer, R replay audio
  useEffect(() => {
    if (phase !== 'studying' || !currentCard) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;

      if ((ev.code === 'Space' || ev.key === 'Enter') && !revealed) {
        ev.preventDefault();
        setRevealed(true);
      } else if (ev.key.toLowerCase() === 'r') {
        ev.preventDefault();
        void playCardAudio(currentCard);
      } else if (revealed && ['1', '2', '3', '4'].includes(ev.key)) {
        ev.preventDefault();
        void handleAnswer(Number(ev.key) as 1 | 2 | 3 | 4);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentCard, handleAnswer, phase, playCardAudio, revealed]);

  const handleSnooze = async () => {
    const snoozeUntil = Date.now() + 5 * 60_000;
    if (typeof window !== 'undefined') {
      localStorage.setItem(ANKI_SNOOZE_UNTIL_KEY, String(snoozeUntil));
    }
    setSnoozesUsed((n) => n + 1);
    toast.info('Đã hoãn đợt học Anki 5 phút.');
    if (isTauriRuntime()) {
      await invokeTauriCommand('snooze_anki_sprint', { minutes: 5 });
    } else {
      setPhase('idle');
    }
  };

  const handleCloseTauriSprint = async () => {
    if (isTauriRuntime()) {
      await invokeTauriCommand('finish_anki_sprint');
    } else {
      setPhase('idle');
    }
  };

  const startSpokenDrill = async () => {
    if (!currentCard) return;
    setSpokenResult(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setCheckingSpeech(true);
        try {
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          const { wav } = await audioBlobToWav16k(blob);
          const form = new FormData();
          form.append('file', new File([wav], 'anki-drill.wav', { type: 'audio/wav' }));
          form.append('withTimestamps', '0');

          const sttRes = await fetch('/api/voice/stt', { method: 'POST', body: form });
          const sttData = await sttRes.json();
          if (!sttRes.ok) throw new Error(sttData?.error?.message || 'STT failed');
          const transcript = String(sttData.text ?? '').trim();
          if (!transcript) {
            toast.warning('Không nghe rõ câu bạn nói, hãy thử lại nhé.');
            return;
          }

          const reviewRes = await fetch('/api/vocab/review', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              term: currentCard.primaryTerm,
              meaning: currentCard.backText.slice(0, 200),
              sentence: transcript
            })
          });
          const reviewData = await reviewRes.json();
          if (!reviewRes.ok) throw new Error(reviewData?.error?.message || 'Review failed');
          const review = reviewData.result ?? reviewData;
          setSpokenResult({
            transcript,
            correct: Boolean(review.correct),
            feedback: String(review.feedback ?? ''),
            betterSentence: String(review.betterSentence ?? '')
          });
          setRevealed(true);
        } catch (err) {
          toast.error(err instanceof Error ? err.message : 'Lỗi kiểm tra câu nói.');
        } finally {
          setCheckingSpeech(false);
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      toast.error('Không truy cập được micro để luyện nói.');
    }
  };

  const stopSpokenDrill = () => {
    recorderRef.current?.stop();
    recorderRef.current = null;
    setRecording(false);
  };

  const progressPct = totalTarget > 0 ? Math.min(100, (completedCount / totalTarget) * 100) : 0;

  return (
    <div
      className={cn(
        'flex flex-col gap-4',
        standalone && 'bg-background text-foreground h-dvh w-screen overflow-y-auto p-4'
      )}
    >
      {/* Top Sprint Header */}
      <div
        data-tauri-drag-region={standalone ? true : undefined}
        className='flex flex-wrap items-center justify-between gap-2'
      >
        <div className='flex items-center gap-2'>
          <Icons.cards className='text-primary size-4' />
          <span className='text-sm font-semibold'>Anki Study Sprint</span>
          {deckName && (
            <Badge variant='secondary' className='max-w-44 truncate text-[11px]'>
              {deckName}
            </Badge>
          )}
          {strictMode && (
            <Badge variant='outline' className='text-[10px]'>
              Strict Mode
            </Badge>
          )}
        </div>

        <div className='flex items-center gap-2'>
          {phase === 'studying' && !strictMode && snoozesUsed < 2 && (
            <Button type='button' size='sm' variant='ghost' onClick={() => void handleSnooze()}>
              <Icons.clock className='mr-1 size-3.5' />
              Snooze 5m
            </Button>
          )}
          {!standalone && (
            <Link
              href='/dashboard/settings/anki'
              className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
            >
              <Icons.settings className='mr-1.5 size-3.5' />
              Anki Settings
            </Link>
          )}
        </div>
      </div>

      {phase === 'studying' && (
        <div className='space-y-1.5'>
          <div className='text-muted-foreground flex items-center justify-between text-xs'>
            <span className='tabular-nums'>
              Card {Math.min(completedCount + 1, totalTarget)} / {totalTarget}
            </span>
            <span className='tabular-nums'>
              Done: {completedCount} · Remaining: {queue.length}
            </span>
          </div>
          <Progress value={progressPct} className='h-2' />
        </div>
      )}

      {/* IDLE */}
      {phase === 'idle' && (
        <Card>
          <CardHeader>
            <CardTitle className='text-base'>Ready for an Anki Study Sprint?</CardTitle>
            <CardDescription>
              Pulls {settings?.['anki.cardsPerSprint'] ?? 30} cards (
              {settings?.['anki.filter'] ?? 'new_and_due'}) directly from your local Anki Desktop
              and syncs your ratings back automatically.
            </CardDescription>
          </CardHeader>
          <CardContent className='flex flex-wrap items-center gap-3'>
            <Button type='button' onClick={() => void loadSprint()}>
              <Icons.player className='mr-1.5 size-4' />
              Start Sprint ({settings?.['anki.cardsPerSprint'] ?? 30} Cards)
            </Button>
            <span className='text-muted-foreground text-xs'>
              Auto-sprint:{' '}
              {settings?.['anki.enabled']
                ? `ON · every ${settings['anki.intervalMinutes']} min (${settings['anki.activeHoursStart']}:00–${settings['anki.activeHoursEnd']}:00)`
                : 'OFF (enable in Settings → Anki)'}
            </span>
          </CardContent>
        </Card>
      )}

      {/* LOADING */}
      {phase === 'loading' && (
        <Card>
          <CardContent className='flex items-center justify-center gap-2 py-12 text-sm'>
            <Icons.spinner className='size-4 animate-spin' />
            Fetching cards from Anki Desktop (AnkiConnect)...
          </CardContent>
        </Card>
      )}

      {/* ERROR */}
      {phase === 'error' && (
        <Card>
          <CardHeader>
            <CardTitle className='text-destructive text-base'>AnkiConnect Unavailable</CardTitle>
            <CardDescription>{errorMsg}</CardDescription>
          </CardHeader>
          <CardContent className='flex flex-wrap gap-2'>
            <Button type='button' size='sm' onClick={() => void loadSprint()}>
              <Icons.refresh className='mr-1.5 size-3.5' />
              Retry
            </Button>
            {standalone ? (
              <Button
                type='button'
                size='sm'
                variant='outline'
                onClick={() => void handleCloseTauriSprint()}
              >
                Hide Window
              </Button>
            ) : (
              <Link
                href='/dashboard/settings/anki'
                className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
              >
                Check Anki Settings
              </Link>
            )}
          </CardContent>
        </Card>
      )}

      {/* EMPTY */}
      {phase === 'empty' && (
        <Card>
          <CardHeader>
            <CardTitle className='text-base'>All caught up!</CardTitle>
            <CardDescription>
              No matching cards left in {deckName || 'your selected Anki deck'} right now.
            </CardDescription>
          </CardHeader>
          <CardContent className='flex gap-2'>
            <Button type='button' size='sm' variant='outline' onClick={() => void loadSprint()}>
              Refresh
            </Button>
            {standalone && (
              <Button type='button' size='sm' onClick={() => void handleCloseTauriSprint()}>
                Return to Mini
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* STUDYING */}
      {phase === 'studying' && currentCard && (
        <Card className='flex flex-1 flex-col justify-between'>
          <CardHeader className='space-y-3'>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <div className='flex items-center gap-1.5'>
                <Badge
                  variant={currentCard.isNew ? 'default' : 'secondary'}
                  className='text-[10px]'
                >
                  {currentCard.isNew ? 'NEW' : `REVIEW · ${currentCard.intervalDays}d`}
                </Badge>
                {currentCard.lapses >= 3 && (
                  <Badge variant='destructive' className='text-[10px]'>
                    Leech ({currentCard.lapses} lapses)
                  </Badge>
                )}
              </div>
              <div className='flex items-center gap-1.5'>
                <Button
                  type='button'
                  size='sm'
                  variant='ghost'
                  onClick={() => void playCardAudio(currentCard)}
                  disabled={playingAudio}
                  title='Play pronunciation (R)'
                >
                  {playingAudio ? (
                    <Icons.spinner className='size-3.5 animate-spin' />
                  ) : (
                    <Icons.volume className='size-3.5' />
                  )}
                </Button>
                {!recording ? (
                  <Button
                    type='button'
                    size='sm'
                    variant='outline'
                    onClick={() => void startSpokenDrill()}
                    disabled={checkingSpeech}
                    title='Speak a sentence using this word'
                  >
                    {checkingSpeech ? (
                      <Icons.spinner className='mr-1 size-3.5 animate-spin' />
                    ) : (
                      <Icons.mic className='mr-1 size-3.5' />
                    )}
                    Speak
                  </Button>
                ) : (
                  <Button type='button' size='sm' variant='destructive' onClick={stopSpokenDrill}>
                    <Icons.stop className='mr-1 size-3.5' />
                    Stop
                  </Button>
                )}
              </div>
            </div>

            <div className='bg-muted/30 min-h-24 rounded-lg border p-4 text-center'>
              <p className='text-lg font-semibold whitespace-pre-line'>{currentCard.frontText}</p>
            </div>
          </CardHeader>

          <CardContent className='space-y-4'>
            {revealed && (
              <div className='bg-primary/5 border-primary/20 rounded-lg border p-4 text-sm whitespace-pre-line'>
                {currentCard.backText || '(No back text)'}
              </div>
            )}

            {spokenResult && (
              <div className='bg-muted/40 space-y-1.5 rounded-lg border p-3 text-xs'>
                <div className='flex items-center gap-2'>
                  <Badge variant={spokenResult.correct ? 'default' : 'destructive'}>
                    {spokenResult.correct ? 'Great sentence!' : 'Needs tweak'}
                  </Badge>
                  <span className='text-muted-foreground italic'>
                    &ldquo;{spokenResult.transcript}&rdquo;
                  </span>
                </div>
                <p>{spokenResult.feedback}</p>
                {spokenResult.betterSentence && (
                  <p className='text-foreground font-medium'>
                    Natural version: &ldquo;{spokenResult.betterSentence}&rdquo;
                  </p>
                )}
              </div>
            )}

            {!revealed ? (
              <Button type='button' className='w-full' size='lg' onClick={() => setRevealed(true)}>
                Show Answer (Space)
              </Button>
            ) : (
              <div className='grid grid-cols-4 gap-2'>
                {EASE_BUTTONS.map((btn) => (
                  <Button
                    key={btn.ease}
                    type='button'
                    variant={btn.variant}
                    disabled={submitting}
                    onClick={() => void handleAnswer(btn.ease)}
                    className='flex flex-col gap-0.5 py-5 text-xs'
                  >
                    <span className='font-semibold'>{btn.label}</span>
                    <span className='opacity-75 text-[10px]'>[{btn.key}]</span>
                  </Button>
                ))}
              </div>
            )}

            <p className='text-muted-foreground text-center text-[11px]'>
              Shortcuts: Space flip · 1 Again · 2 Hard · 3 Good · 4 Easy · R replay audio
            </p>
          </CardContent>
        </Card>
      )}

      {/* DONE */}
      {phase === 'done' && (
        <Card>
          <CardHeader>
            <CardTitle className='flex items-center gap-2 text-base'>
              <Icons.circleCheck className='text-primary size-5' />
              Sprint Complete! ({totalTarget} cards)
            </CardTitle>
            <CardDescription>
              Synced to Anki Desktop in {elapsedSec}s · Good/Easy:{' '}
              {totalTarget > 0 ? Math.round((goodEasyCount / totalTarget) * 100) : 100}% · Again
              retries: {againCount}
            </CardDescription>
          </CardHeader>
          <CardContent className='flex flex-wrap gap-2'>
            <Button type='button' onClick={() => void handleCloseTauriSprint()}>
              {standalone ? 'Done & Minimize' : 'Done'}
            </Button>
            <Button type='button' variant='outline' onClick={() => void loadSprint()}>
              Do Another {settings?.['anki.cardsPerSprint'] ?? 30} Cards
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
