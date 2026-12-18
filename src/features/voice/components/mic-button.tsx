'use client';

import { Button } from '@/components/ui/button';
import { Icons } from '@/components/icons';
import type { VoiceState } from '../engine/types';

interface MicButtonProps {
  state: VoiceState;
  loading?: boolean;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onRetry?: () => void;
}

export function MicButton({
  state,
  loading = false,
  onStart,
  onPause,
  onResume,
  onRetry
}: MicButtonProps) {
  if (state === 'idle' || state === 'ended') {
    return (
      <Button size='lg' onClick={onStart} disabled={loading} className='gap-2 rounded-full px-6'>
        {loading ? (
          <Icons.spinner className='size-4 animate-spin' />
        ) : (
          <Icons.mic className='size-4' />
        )}
        Start Speaking
      </Button>
    );
  }

  if (state === 'error' && onRetry) {
    return (
      <Button size='lg' variant='destructive' onClick={onRetry} className='gap-2 rounded-full px-6'>
        <Icons.refresh className='size-4' />
        Retry Mic
      </Button>
    );
  }

  if (state === 'paused') {
    return (
      <Button size='lg' onClick={onResume} className='gap-2 rounded-full px-6'>
        <Icons.player className='size-4' />
        Resume
      </Button>
    );
  }

  return (
    <Button
      size='lg'
      variant='secondary'
      onClick={onPause}
      disabled={state === 'starting'}
      className='gap-2 rounded-full px-6'
    >
      <Icons.pause className='size-4' />
      Pause Mic
    </Button>
  );
}
