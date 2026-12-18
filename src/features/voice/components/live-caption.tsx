'use client';

import { cn } from '@/lib/utils';
import type { VoiceState } from '../engine/types';

interface LiveCaptionProps {
  text: string;
  state: VoiceState;
  compact?: boolean;
  className?: string;
}

export function LiveCaption({ text, state, compact = false, className }: LiveCaptionProps) {
  const displayText =
    text ||
    (state === 'listening'
      ? 'Speak naturally whenever you are ready...'
      : state === 'paused'
        ? 'Microphone paused.'
        : state === 'idle'
          ? 'Press Start to begin.'
          : '...');

  return (
    <div
      className={cn(
        'bg-muted/40 rounded-lg border text-center',
        compact ? 'px-2.5 py-1.5 text-xs' : 'px-4 py-3 text-sm',
        className
      )}
    >
      <p className={cn('text-foreground/90 leading-relaxed', compact && 'line-clamp-2')}>
        {displayText}
      </p>
    </div>
  );
}
