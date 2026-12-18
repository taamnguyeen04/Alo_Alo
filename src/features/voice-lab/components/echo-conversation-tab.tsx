'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Icons } from '@/components/icons';
import { EchoController } from '@/features/voice/engine/echo-controller';
import { useVoiceSession } from '@/features/voice/hooks/use-voice-session';
import { DevLatencyHud } from '@/features/voice/components/dev-latency-hud';
import { LiveCaption } from '@/features/voice/components/live-caption';
import { MicButton } from '@/features/voice/components/mic-button';
import { SessionToolbar } from '@/features/voice/components/session-toolbar';
import { StateBadge } from '@/features/voice/components/state-badge';
import { TranscriptView } from '@/features/voice/components/transcript-view';
import { VoiceOrb } from '@/features/voice/components/voice-orb';

export function EchoConversationTab() {
  const controller = useMemo(() => new EchoController(), []);
  const session = useVoiceSession({
    controller,
    room: 'echo',
    headphones: false,
    redemptionMs: 900,
    withTimestamps: true
  });
  const [textDraft, setTextDraft] = useState('');

  const handleTextSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!textDraft.trim()) return;
    const text = textDraft.trim();
    setTextDraft('');
    await session.sendTextFallback(text);
  };

  return (
    <div className='flex flex-col gap-4'>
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
        onEnd={() => void session.end()}
      />

      <div className='grid gap-4 lg:grid-cols-5'>
        <Card className='lg:col-span-2'>
          <CardHeader className='items-center text-center'>
            <StateBadge state={session.state} />
            <CardTitle className='mt-2 text-base'>Hands-Free Echo Test</CardTitle>
            <CardDescription>
              Uses Silero VAD v5 locally in the browser, STT, streaming Echo LLM and sentence TTS.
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
            <CardTitle className='text-base'>Live Transcript</CardTitle>
            <CardDescription>
              Type below if you are in a noisy room or want to test without a microphone.
            </CardDescription>
          </CardHeader>
          <CardContent className='flex flex-1 flex-col gap-3'>
            <TranscriptView items={session.transcript} className='h-80 flex-1' />
            <form onSubmit={handleTextSubmit} className='flex gap-2'>
              <Input
                value={textDraft}
                onChange={(e) => setTextDraft(e.target.value)}
                placeholder='Fallback text input (press Enter)...'
                disabled={session.state === 'idle' || session.state === 'ended'}
              />
              <Button
                type='submit'
                variant='secondary'
                disabled={
                  session.state === 'idle' || session.state === 'ended' || !textDraft.trim()
                }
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
