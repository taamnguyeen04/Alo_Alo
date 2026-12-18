'use client';

import { Button } from '@/components/ui/button';
import { Icons } from '@/components/icons';

interface BusyToggleProps {
  busy: boolean;
  disabled?: boolean;
  onToggle: (next: boolean) => void;
}

export function BusyToggle({ busy, disabled = false, onToggle }: BusyToggleProps) {
  return (
    <Button
      type='button'
      size='sm'
      variant={busy ? 'destructive' : 'outline'}
      disabled={disabled}
      onClick={() => onToggle(!busy)}
      className='gap-1.5'
      title='Stops microphone track completely when busy'
    >
      {busy ? <Icons.micOff className='size-3.5' /> : <Icons.mic className='size-3.5' />}
      {busy ? "I'm busy (Mic off)" : "I'm busy"}
    </Button>
  );
}
