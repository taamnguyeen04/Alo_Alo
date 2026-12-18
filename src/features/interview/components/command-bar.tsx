'use client';

import { Button } from '@/components/ui/button';
import { Icons } from '@/components/icons';
import type { RoomCommandKind } from '@/features/voice/engine/types';

interface CommandBarProps {
  disabled?: boolean;
  thinkingHold: boolean;
  onCommand: (cmd: RoomCommandKind) => void;
  onToggleThinkingHold: () => void;
}

export function CommandBar({
  disabled = false,
  thinkingHold,
  onCommand,
  onToggleThinkingHold
}: CommandBarProps) {
  return (
    <div className='flex flex-wrap items-center justify-center gap-2'>
      <Button
        type='button'
        size='sm'
        variant='outline'
        disabled={disabled}
        onClick={() => onCommand('hint')}
        className='gap-1.5'
      >
        <Icons.bulb className='size-3.5' />
        Hint
      </Button>
      <Button
        type='button'
        size='sm'
        variant='outline'
        disabled={disabled}
        onClick={() => onCommand('repeat')}
        className='gap-1.5'
      >
        <Icons.refresh className='size-3.5' />
        Repeat
      </Button>
      <Button
        type='button'
        size='sm'
        variant='outline'
        disabled={disabled}
        onClick={() => onCommand('slower')}
        className='gap-1.5'
      >
        <Icons.volume className='size-3.5' />
        Slower
      </Button>
      <Button
        type='button'
        size='sm'
        variant='outline'
        disabled={disabled}
        onClick={() => onCommand('skip')}
        className='gap-1.5'
      >
        <Icons.skipForward className='size-3.5' />
        Skip
      </Button>
      <Button
        type='button'
        size='sm'
        variant={thinkingHold ? 'default' : 'secondary'}
        disabled={disabled}
        onClick={onToggleThinkingHold}
        className='gap-1.5'
        title='Pause auto-submit while you pause and think'
      >
        <Icons.clock className='size-3.5' />
        {thinkingHold ? 'Done thinking (Submit)' : "I'm thinking..."}
      </Button>
    </div>
  );
}
