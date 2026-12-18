'use client';

import { Button } from '@/components/ui/button';
import { Icons } from '@/components/icons';
import { cn } from '@/lib/utils';
import type { VoiceState } from '../engine/types';

interface SessionToolbarProps {
  state: VoiceState;
  elapsedSec: number;
  estimatedCostUsd: number;
  isMuted: boolean;
  headphones: boolean;
  onToggleMute: () => void;
  onToggleHeadphones: () => void;
  onPauseOrResume: () => void;
  onEnd: () => void;
  extraActions?: React.ReactNode;
  className?: string;
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function SessionToolbar({
  state,
  elapsedSec,
  estimatedCostUsd,
  isMuted,
  headphones,
  onToggleMute,
  onToggleHeadphones,
  onPauseOrResume,
  onEnd,
  extraActions,
  className
}: SessionToolbarProps) {
  const active = state !== 'idle' && state !== 'ended';

  return (
    <div
      className={cn(
        'bg-card flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2',
        className
      )}
    >
      <div className='text-muted-foreground flex items-center gap-3 text-xs tabular-nums'>
        <span className='flex items-center gap-1'>
          <Icons.clock className='size-3.5' />
          {formatDuration(elapsedSec)}
        </span>
        <span>Est. ${estimatedCostUsd.toFixed(4)}</span>
      </div>

      <div className='flex flex-wrap items-center gap-1.5'>
        {extraActions}
        <Button
          type='button'
          size='sm'
          variant={headphones ? 'secondary' : 'ghost'}
          onClick={onToggleHeadphones}
          title={
            headphones
              ? 'Headphones mode ON (barge-in enabled)'
              : 'Speaker mode (VAD pauses while AI speaks)'
          }
        >
          <Icons.headphones className='mr-1 size-3.5' />
          {headphones ? 'Headphones' : 'Speakers'}
        </Button>

        <Button
          type='button'
          size='sm'
          variant={isMuted ? 'secondary' : 'ghost'}
          onClick={onToggleMute}
          title='Toggle AI audio (M)'
        >
          {isMuted ? <Icons.volumeOff className='size-4' /> : <Icons.volume className='size-4' />}
        </Button>

        {active && (
          <>
            <Button
              type='button'
              size='sm'
              variant='outline'
              onClick={onPauseOrResume}
              title='Pause / Resume (P)'
            >
              {state === 'paused' ? (
                <Icons.player className='mr-1 size-3.5' />
              ) : (
                <Icons.pause className='mr-1 size-3.5' />
              )}
              {state === 'paused' ? 'Resume' : 'Pause'}
            </Button>

            <Button type='button' size='sm' variant='destructive' onClick={onEnd}>
              <Icons.stop className='mr-1 size-3.5' />
              End
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
