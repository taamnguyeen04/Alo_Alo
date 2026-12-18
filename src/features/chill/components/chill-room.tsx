'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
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
import { decideTauriToggleAction, useTauriBridge } from '@/features/voice/hooks/use-tauri-bridge';
import { useVoiceSession } from '@/features/voice/hooks/use-voice-session';
import { ChillController } from '../chill-controller';
import { useDocumentPip } from '../pip/use-document-pip';
import type { ChillSummary, ChillTopic } from '../schemas';
import { CHILL_TOPICS } from '../topics';
import { BusyToggle } from './busy-toggle';
import { ChillMini } from './chill-mini';
import { ChillSummaryView } from './chill-summary';
import { TopicPicker } from './topic-picker';

interface ChillRoomProps {
  miniOnly?: boolean;
}

export function ChillRoom({ miniOnly = false }: ChillRoomProps) {
  const queryClient = useQueryClient();
  const { data: settings } = useQuery(settingsQueries.detail());
  const [selectedTopic, setSelectedTopic] = useState<ChillTopic>(CHILL_TOPICS[0]!);
  const [summary, setSummary] = useState<ChillSummary | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [textDraft, setTextDraft] = useState('');
  const pip = useDocumentPip();
  const silenceAutoEndRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const controller = useMemo(
    () =>
      new ChillController({
        topic: CHILL_TOPICS[0]!,
        keepRecordings: false,
        onSummaryReady: (result) => {
          setSummary(result);
          setSummarizing(false);
          void queryClient.invalidateQueries({ queryKey: ['usage'] });
          void queryClient.invalidateQueries({ queryKey: ['sessions'] });
          void queryClient.invalidateQueries({ queryKey: ['vocab'] });
        }
      }),
    [queryClient]
  );

  const session = useVoiceSession({
    controller,
    room: 'chill',
    headphones: settings?.['voice.headphones'] ?? false,
    positiveSpeechThreshold: settings?.['vad.positiveSpeechThreshold'] ?? 0.5,
    redemptionMs: settings?.['vad.redemptionMs.chill'] ?? 900,
    deviceId: settings?.['voice.deviceId'] || undefined,
    ttsVoice: settings?.['tts.voice'],
    ttsSpeed: settings?.['tts.speed'],
    proactiveIdleMinutes: settings?.['chill.proactiveMinutes'] ?? 0,
    withTimestamps: false
  });

  // Auto-end session after 5 minutes of continuous listening silence when not busy
  useEffect(() => {
    if (silenceAutoEndRef.current) {
      clearTimeout(silenceAutoEndRef.current);
      silenceAutoEndRef.current = null;
    }
    if (session.state === 'listening' && !session.isBusy && session.transcript.length > 0) {
      silenceAutoEndRef.current = setTimeout(() => {
        toast.info('5 phút im lặng — đang kết thúc và tóm tắt buổi Chill.');
        setSummarizing(true);
        void session.end();
      }, 5 * 60_000);
    }
    return () => {
      if (silenceAutoEndRef.current) clearTimeout(silenceAutoEndRef.current);
    };
  }, [session]);

  useEffect(() => {
    controller.setKeepRecordings(Boolean(settings?.['recordings.keep']));
  }, [controller, settings]);

  const isActive = session.state !== 'idle' && session.state !== 'ended';

  const handleSelectTopic = (topic: ChillTopic) => {
    setSelectedTopic(topic);
    controller.setTopic(topic);
  };

  const handleStart = useCallback(async () => {
    setSummary(null);
    controller.setTopic(selectedTopic);
    await session.start();
  }, [controller, selectedTopic, session]);

  const handleEnd = useCallback(async () => {
    pip.closePip();
    setSummarizing(true);
    await session.end();
    setSummarizing(false);
  }, [pip, session]);

  const handlePauseOrResume = useCallback(() => {
    if (session.state === 'paused') {
      void session.resume();
    } else {
      void session.pause();
    }
  }, [session]);

  const handleTauriToggle = useCallback(() => {
    const action = decideTauriToggleAction(session.state);
    if (action === 'start') {
      void handleStart();
    } else if (action === 'resume') {
      void session.resume();
    } else {
      void session.pause();
    }
  }, [handleStart, session]);

  const tauri = useTauriBridge({ onToggleListen: handleTauriToggle });

  const handleTogglePip = useCallback(() => {
    if (pip.supported) {
      void (pip.isOpen ? pip.closePip() : pip.openPip());
    }
  }, [pip]);

  const handleTextSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!textDraft.trim()) return;
    const text = textDraft.trim();
    setTextDraft('');
    await session.sendTextFallback(text);
  };

  useRoomShortcuts({
    active: isActive,
    onToggleMute: session.toggleMute,
    onTogglePause: handlePauseOrResume,
    onRequestEnd: () => void handleEnd(),
    onTogglePip: handleTogglePip
  });

  if (miniOnly) {
    return (
      <ChillMini
        state={session.state}
        volume={session.volume}
        caption={session.liveCaption}
        isMuted={session.isMuted}
        loading={session.vadLoading}
        isTauri={tauri.isTauri}
        onStart={() => void handleStart()}
        onPauseOrResume={handlePauseOrResume}
        onToggleMute={() => session.toggleMute()}
        onEnd={() => void handleEnd()}
      />
    );
  }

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
        onPauseOrResume={handlePauseOrResume}
        onEnd={() => void handleEnd()}
        extraActions={
          <>
            {isActive && (
              <BusyToggle
                busy={session.isBusy}
                onToggle={(next) => void session.setBusyMode(next)}
              />
            )}
            {pip.supported ? (
              <Button
                type='button'
                size='sm'
                variant={pip.isOpen ? 'secondary' : 'outline'}
                onClick={() => void (pip.isOpen ? pip.closePip() : pip.openPip())}
                title='Pop out floating window (Ctrl+Shift+P)'
              >
                <Icons.pip className='mr-1.5 size-3.5' />
                {pip.isOpen ? 'Close PiP' : 'Float PiP'}
              </Button>
            ) : (
              <Badge variant='outline' className='text-[11px]'>
                PiP requires Chrome/Edge 116+
              </Badge>
            )}
          </>
        }
      />

      {!isActive && !summary && (
        <Card>
          <CardHeader>
            <CardTitle className='flex items-center gap-2 text-base'>
              <Icons.coffee className='size-4' />
              Pick a casual topic
            </CardTitle>
            <CardDescription>
              No mid-conversation corrections — just relaxed English reflexes. Summary & new words
              appear when you click End.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TopicPicker
              selected={selectedTopic}
              onSelect={handleSelectTopic}
              disabled={isActive}
            />
          </CardContent>
        </Card>
      )}

      {summarizing && (
        <Card>
          <CardContent className='flex items-center justify-center gap-2 py-8 text-sm'>
            <Icons.spinner className='size-4 animate-spin' />
            Generating session summary and saving new vocabulary...
          </CardContent>
        </Card>
      )}

      {summary && !isActive && (
        <ChillSummaryView
          summary={summary}
          onNewSession={() => {
            setSummary(null);
          }}
        />
      )}

      {!summary && (
        <div className='grid gap-5 lg:grid-cols-5'>
          <Card className='lg:col-span-2'>
            <CardHeader className='items-center text-center'>
              <StateBadge state={session.state} />
              <CardTitle className='mt-2 text-base'>{selectedTopic.title}</CardTitle>
              <CardDescription>
                {pip.isOpen
                  ? 'Floating Picture-in-Picture window is active.'
                  : 'Speak naturally — Alo responds automatically when you finish.'}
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
                onStart={() => void handleStart()}
                onPause={() => void session.pause()}
                onResume={() => void session.resume()}
                onRetry={() => void session.retry()}
              />
              <DevLatencyHud latencies={session.latencies} />
            </CardContent>
          </Card>

          <Card className='flex flex-col lg:col-span-3'>
            <CardHeader>
              <CardTitle className='text-base'>Conversation</CardTitle>
              <CardDescription>
                Shortcuts: M mute AI · P pause/resume · Esc end · Ctrl+Shift+P floating PiP.
              </CardDescription>
            </CardHeader>
            <CardContent className='flex flex-1 flex-col gap-3'>
              <TranscriptView items={session.transcript} className='h-80 flex-1' />
              <form onSubmit={handleTextSubmit} className='flex gap-2'>
                <Input
                  value={textDraft}
                  onChange={(e) => setTextDraft(e.target.value)}
                  placeholder='Type instead of speaking (fallback)...'
                  disabled={!isActive}
                />
                <Button type='submit' variant='secondary' disabled={!isActive || !textDraft.trim()}>
                  <Icons.send className='size-4' />
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {pip.pipWindow &&
        createPortal(
          <ChillMini
            state={session.state}
            volume={session.volume}
            caption={session.liveCaption}
            isMuted={session.isMuted}
            onPauseOrResume={handlePauseOrResume}
            onToggleMute={() => session.toggleMute()}
            onEnd={() => void handleEnd()}
          />,
          pip.pipWindow.document.body
        )}
    </div>
  );
}
