'use client';

import { Button } from '@/components/ui/button';
import { Icons } from '@/components/icons';
import { LiveCaption } from '@/features/voice/components/live-caption';
import { StateBadge } from '@/features/voice/components/state-badge';
import { VoiceOrb } from '@/features/voice/components/voice-orb';
import type { VoiceState } from '@/features/voice/engine/types';

interface ChillMiniProps {
  state: VoiceState;
  volume: number;
  caption: string;
  isMuted: boolean;
  onPauseOrResume: () => void;
  onToggleMute: () => void;
  onEnd: () => void;
}

export function ChillMini({
  state,
  volume,
  caption,
  isMuted,
  onPauseOrResume,
  onToggleMute,
  onEnd
}: ChillMiniProps) {
  return (
    <div className='bg-background text-foreground flex h-screen w-screen flex-col justify-between gap-2 p-3 select-none'>
      <div className='flex items-center gap-3'>
        <VoiceOrb state={state} volume={volume} size='sm' className='shrink-0' />
        <div className='min-w-0 flex-1 space-y-1.5'>
          <StateBadge state={state} />
          <LiveCaption text={caption} state={state} compact />
        </div>
      </div>

      <div className='flex items-center justify-center gap-2'>
        <Button
          type='button'
          size='sm'
          variant='outline'
          onClick={onPauseOrResume}
          className='flex-1 gap-1 text-xs'
        >
          {state === 'paused' ? (
            <Icons.player className='size-3.5' />
          ) : (
            <Icons.pause className='size-3.5' />
          )}
          {state === 'paused' ? 'Resume' : 'Pause'}
        </Button>
        <Button
          type='button'
          size='sm'
          variant={isMuted ? 'secondary' : 'outline'}
          onClick={onToggleMute}
          aria-label='Toggle mute'
        >
          {isMuted ? (
            <Icons.volumeOff className='size-3.5' />
          ) : (
            <Icons.volume className='size-3.5' />
          )}
        </Button>
        <Button
          type='button'
          size='sm'
          variant='destructive'
          onClick={onEnd}
          className='gap-1 text-xs'
        >
          <Icons.stop className='size-3.5' />
          End
        </Button>
      </div>
    </div>
  );
}
