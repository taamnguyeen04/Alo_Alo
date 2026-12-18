'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Icons } from '@/components/icons';
import { settingsQueries } from '@/features/settings/api/queries';
import { DevLatencyHud } from '@/features/voice/components/dev-latency-hud';
import { LiveCaption } from '@/features/voice/components/live-caption';
import { MicButton } from '@/features/voice/components/mic-button';
import { SessionToolbar } from '@/features/voice/components/session-toolbar';
import { StateBadge } from '@/features/voice/components/state-badge';
import { TranscriptView } from '@/features/voice/components/transcript-view';
import { VoiceOrb } from '@/features/voice/components/voice-orb';
import { useRoomShortcuts } from '@/features/voice/hooks/use-room-shortcuts';
import { useVoiceSession } from '@/features/voice/hooks/use-voice-session';
import { IeltsController, type IeltsUiState } from '../ielts-controller';
import type { IeltsTestScript } from '../schemas';
import { CueCard } from './cue-card';
import { LongTurnTimer } from './long-turn-timer';

interface IeltsRoomProps {
  sessionId: string;
  script: IeltsTestScript;
}

const PART_STEPS = ['Part 1', 'Part 2', 'Part 3'] as const;

export function IeltsRoom({ sessionId, script }: IeltsRoomProps) {
  const router = useRouter();
  const { data: settings } = useQuery(settingsQueries.detail());
  const [evaluating, setEvaluating] = useState(false);
  const [textDraft, setTextDraft] = useState('');
  const [uiState, setUiState] = useState<IeltsUiState>({
    phase: 'idle',
    partLabel: script.mode === 'part2' ? 'Part 2' : script.mode === 'part3' ? 'Part 3' : 'Part 1',
    topicLabel: 'Ready to begin',
    cueCard: null,
    questionText: ''
  });

  const controller = useMemo(() => new IeltsController({ sessionId, script }), [script, sessionId]);

  const session = useVoiceSession({
    controller,
    room: 'ielts',
    headphones: settings?.['voice.headphones'] ?? false,
    positiveSpeechThreshold: settings?.['vad.positiveSpeechThreshold'] ?? 0.5,
    redemptionMs: settings?.['vad.redemptionMs.ielts'] ?? 1200,
    deviceId: settings?.['voice.deviceId'] || undefined,
    ttsVoice: settings?.['tts.voice'],
    ttsSpeed: settings?.['tts.speed'],
    withTimestamps: true,
    onUiUpdate: (next) => setUiState(next as unknown as IeltsUiState),
    onSessionFinished: () => {
      router.push(`/dashboard/ielts/report/${sessionId}`);
    }
  });

  useEffect(() => {
    controller.setKeepRecordings(Boolean(settings?.['recordings.keep']));
  }, [controller, settings]);

  const isActive = session.state !== 'idle' && session.state !== 'ended';

  const handleFinish = useCallback(async () => {
    setEvaluating(true);
    toast.info('Rating all 4 IELTS Speaking criteria...');
    await session.end();
    setEvaluating(false);
  }, [session]);

  const handlePauseOrResume = useCallback(() => {
    if (session.state === 'paused') {
      void session.resume();
    } else {
      void session.pause();
    }
  }, [session]);

  useRoomShortcuts({
    active: isActive,
    onToggleMute: session.toggleMute,
    onTogglePause: handlePauseOrResume,
    onRequestEnd: () => void handleFinish()
  });

  const handleTextSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!textDraft.trim()) return;
    const text = textDraft.trim();
    setTextDraft('');
    await session.sendTextFallback(text);
  };

  return (
    <div className='flex flex-col gap-5'>
      <SessionToolbar
        state={session.state}
        elapsedSec={session.elapsedSec}
        estimatedCostUsd={session.estimatedCostUsd}
        isMuted={session.isMuted}
        headphones={session.headphones}
        onToggleMute={() => session.toggleMute()}
        onToggleHeadphones={() => session.setHeadphones(!session.headphones)}
        onPauseOrResume={() => {
          if (session.state === 'paused') {
            void session.resume();
          } else {
            void session.pause();
          }
        }}
        onEnd={() => void handleFinish()}
        extraActions={
          <div className='flex items-center gap-1'>
            {PART_STEPS.map((step) => (
              <Badge
                key={step}
                variant={uiState.partLabel === step ? 'default' : 'outline'}
                className='text-[11px]'
              >
                {step}
              </Badge>
            ))}
          </div>
        }
      />

      {evaluating && (
        <Card>
          <CardContent className='flex items-center justify-center gap-2 py-8 text-sm'>
            <Icons.spinner className='size-4 animate-spin' />
            Calculating four-criterion IELTS Speaking band report and transcript corrections...
          </CardContent>
        </Card>
      )}

      {uiState.cueCard && (uiState.phase === 'part2-prep' || uiState.phase === 'part2-speak') && (
        <CueCard
          cueCard={uiState.cueCard}
          isPrep={uiState.phase === 'part2-prep'}
          remainingMs={uiState.phase === 'part2-prep' ? session.timerRemainingMs : null}
          onStartSpeakingNow={() => void session.triggerTimerNow('prep-ended')}
        />
      )}

      {uiState.phase === 'part2-speak' && session.timerRemainingMs !== null && (
        <LongTurnTimer
          remainingMs={session.timerRemainingMs}
          bufferedSegments={session.longTurnSegments}
          onFinishEarly={() => void session.commitLongTurn()}
        />
      )}

      <div className='grid gap-5 lg:grid-cols-5'>
        <Card className='lg:col-span-2'>
          <CardHeader className='items-center text-center'>
            <StateBadge state={session.state} />
            <CardTitle className='mt-2 text-base'>IELTS Examiner · {uiState.partLabel}</CardTitle>
            <CardDescription>
              {uiState.topicLabel || 'Neutral examiner — no feedback given during the test.'}
            </CardDescription>
          </CardHeader>
          <CardContent className='flex flex-col items-center gap-5'>
            <VoiceOrb state={session.state} volume={session.volume} size='lg' />
            <LiveCaption text={session.liveCaption} state={session.state} className='w-full' />
            {session.error && (
              <p className='text-destructive text-center text-xs'>{session.error}</p>
            )}
            <MicButton
              state={session.state}
              loading={session.vadLoading}
              onStart={() => void session.start()}
              onPause={() => void session.pause()}
              onResume={() => void session.resume()}
              onRetry={() => void session.retry()}
            />
            <DevLatencyHud latencies={session.latencies} />
          </CardContent>
        </Card>

        <Card className='flex flex-col lg:col-span-3'>
          <CardHeader>
            <CardTitle className='text-base'>Exam Transcript</CardTitle>
            <CardDescription>
              Current prompt: {uiState.questionText || 'Press Start Speaking to begin the exam.'} ·
              Shortcuts: M mute · P pause · Esc finish
            </CardDescription>
          </CardHeader>
          <CardContent className='flex flex-1 flex-col gap-3'>
            <TranscriptView items={session.transcript} className='h-96 flex-1' />
            <form onSubmit={handleTextSubmit} className='flex gap-2'>
              <Input
                value={textDraft}
                onChange={(e) => setTextDraft(e.target.value)}
                placeholder='Type answer (fallback)...'
                disabled={!isActive || uiState.phase === 'part2-prep'}
              />
              <Button
                type='submit'
                variant='secondary'
                disabled={!isActive || uiState.phase === 'part2-prep' || !textDraft.trim()}
              >
                <Icons.send className='size-4' />
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
