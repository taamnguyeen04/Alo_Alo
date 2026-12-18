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
import { InterviewController, type InterviewUiState } from '../interview-controller';
import { getMaxFollowUps, type InterviewConfig, type QuestionPlan } from '../schemas';
import { CommandBar } from './command-bar';
import { QuestionProgress } from './question-progress';

interface InterviewRoomProps {
  sessionId: string;
  config: InterviewConfig;
  plan: QuestionPlan;
}

export function InterviewRoom({ sessionId, config, plan }: InterviewRoomProps) {
  const router = useRouter();
  const { data: settings } = useQuery(settingsQueries.detail());
  const [evaluating, setEvaluating] = useState(false);
  const [thinkingHold, setThinkingHold] = useState(false);
  const [textDraft, setTextDraft] = useState('');
  const [uiState, setUiState] = useState<InterviewUiState>({
    questionIndex: 0,
    totalQuestions: plan.questions.length,
    currentQuestion: plan.questions[0] ?? null,
    followUpsUsed: 0,
    maxFollowUps: getMaxFollowUps(config.strictness),
    slowerActive: false
  });

  const controller = useMemo(
    () => new InterviewController({ sessionId, config, plan }),
    [config, plan, sessionId]
  );

  const session = useVoiceSession({
    controller,
    room: 'interview',
    headphones: settings?.['voice.headphones'] ?? false,
    positiveSpeechThreshold: settings?.['vad.positiveSpeechThreshold'] ?? 0.5,
    redemptionMs: settings?.['vad.redemptionMs.interview'] ?? 1400,
    deviceId: settings?.['voice.deviceId'] || undefined,
    ttsVoice: settings?.['tts.voice'],
    ttsSpeed: settings?.['tts.speed'],
    withTimestamps: true,
    onUiUpdate: (nextUi) => {
      setUiState(nextUi as unknown as InterviewUiState);
    },
    onSessionFinished: () => {
      router.push(`/dashboard/interview/report/${sessionId}`);
    }
  });

  useEffect(() => {
    controller.setKeepRecordings(Boolean(settings?.['recordings.keep']));
  }, [controller, settings]);

  const isActive = session.state !== 'idle' && session.state !== 'ended';

  const handleEndAndEvaluate = useCallback(async () => {
    setEvaluating(true);
    toast.info('Evaluating your technical & English performance...');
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
    onRequestEnd: () => void handleEndAndEvaluate()
  });

  const handleToggleThinking = async () => {
    const next = !thinkingHold;
    setThinkingHold(next);
    await session.setThinkingHold(next);
  };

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
        onEnd={() => void handleEndAndEvaluate()}
        extraActions={
          <Badge variant='outline' className='uppercase'>
            {config.level} · {config.strictness}
          </Badge>
        }
      />

      {!isActive && config.showPlanBeforeStart && (
        <Card>
          <CardHeader>
            <CardTitle className='text-base'>Question Plan Preview</CardTitle>
            <CardDescription>
              {plan.questions.length} tailored questions ready. Press Start Speaking when ready.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ol className='list-decimal space-y-2 pl-5 text-sm'>
              {plan.questions.map((q) => (
                <li key={q.id}>
                  <span className='font-medium'>{q.question}</span>{' '}
                  <Badge variant='secondary' className='ml-1 text-[10px]'>
                    {q.topic}
                  </Badge>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}

      <QuestionProgress
        index={uiState.questionIndex}
        total={uiState.totalQuestions}
        question={uiState.currentQuestion}
        followUpsUsed={uiState.followUpsUsed}
        maxFollowUps={uiState.maxFollowUps}
      />

      {evaluating && (
        <Card>
          <CardContent className='flex items-center justify-center gap-2 py-8 text-sm'>
            <Icons.spinner className='size-4 animate-spin' />
            Scoring technical accuracy & English clarity across all questions...
          </CardContent>
        </Card>
      )}

      <div className='grid gap-5 lg:grid-cols-5'>
        <Card className='lg:col-span-2'>
          <CardHeader className='items-center text-center'>
            <StateBadge state={session.state} />
            <CardTitle className='mt-2 text-base'>AI Interviewer</CardTitle>
            <CardDescription>
              Longer silence grace period ({settings?.['vad.redemptionMs.interview'] ?? 1400} ms) so
              you can think while speaking.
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
            {isActive && (
              <CommandBar
                disabled={session.state === 'thinking' || session.state === 'transcribing'}
                thinkingHold={thinkingHold}
                onCommand={(cmd) => void session.sendCommand(cmd)}
                onToggleThinkingHold={() => void handleToggleThinking()}
              />
            )}
            <DevLatencyHud latencies={session.latencies} />
          </CardContent>
        </Card>

        <Card className='flex flex-col lg:col-span-3'>
          <CardHeader>
            <CardTitle className='text-base'>Interview Transcript</CardTitle>
            <CardDescription>
              Speak naturally or type below. Shortcuts: M mute AI · P pause/resume · Esc end.
            </CardDescription>
          </CardHeader>
          <CardContent className='flex flex-1 flex-col gap-3'>
            <TranscriptView items={session.transcript} className='h-96 flex-1' />
            <form onSubmit={handleTextSubmit} className='flex gap-2'>
              <Input
                value={textDraft}
                onChange={(e) => setTextDraft(e.target.value)}
                placeholder='Type answer (fallback)...'
                disabled={!isActive}
              />
              <Button type='submit' variant='secondary' disabled={!isActive || !textDraft.trim()}>
                <Icons.send className='size-4' />
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
