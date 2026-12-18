'use client';

import { Badge } from '@/components/ui/badge';
import { Icons } from '@/components/icons';
import type { VoiceState } from '../engine/types';

interface StateBadgeProps {
  state: VoiceState;
}

const LABELS: Record<
  VoiceState,
  { text: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }
> = {
  idle: { text: 'Ready', variant: 'outline' },
  starting: { text: 'Starting...', variant: 'secondary' },
  listening: { text: 'Listening...', variant: 'secondary' },
  userSpeaking: { text: 'You are speaking', variant: 'default' },
  transcribing: { text: 'Transcribing...', variant: 'secondary' },
  thinking: { text: 'Thinking...', variant: 'secondary' },
  speaking: { text: 'AI speaking', variant: 'default' },
  paused: { text: 'Paused', variant: 'outline' },
  ended: { text: 'Ended', variant: 'outline' },
  error: { text: 'Error', variant: 'destructive' }
};

export function StateBadge({ state }: StateBadgeProps) {
  const cfg = LABELS[state];
  const spinning = state === 'starting' || state === 'transcribing' || state === 'thinking';

  return (
    <Badge variant={cfg.variant} className='gap-1.5 px-2.5 py-0.5 text-xs'>
      {spinning && <Icons.spinner className='size-3 animate-spin' />}
      {state === 'listening' && <Icons.mic className='size-3' />}
      {state === 'userSpeaking' && <Icons.mic className='size-3 animate-pulse' />}
      {state === 'speaking' && <Icons.volume className='size-3' />}
      {state === 'paused' && <Icons.pause className='size-3' />}
      {state === 'error' && <Icons.alertCircle className='size-3' />}
      <span>{cfg.text}</span>
    </Badge>
  );
}
