'use client';

import { cn } from '@/lib/utils';
import type { VoiceState } from '../engine/types';

interface VoiceOrbProps {
  state: VoiceState;
  volume?: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASS: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'size-16',
  md: 'size-28',
  lg: 'size-40'
};

function getOrbColorClass(state: VoiceState): string {
  switch (state) {
    case 'userSpeaking':
      return 'from-chart-2 via-primary to-chart-1';
    case 'listening':
      return 'from-primary/80 via-chart-1/75 to-primary/60';
    case 'speaking':
      return 'from-chart-1 via-chart-4 to-primary';
    case 'thinking':
    case 'transcribing':
    case 'starting':
      return 'from-chart-3 via-primary/70 to-chart-5';
    case 'error':
      return 'from-destructive via-destructive/80 to-destructive/60';
    case 'paused':
    case 'idle':
    case 'ended':
    default:
      return 'from-muted-foreground/40 via-muted to-muted-foreground/30';
  }
}

export function VoiceOrb({ state, volume = 0, size = 'md', className }: VoiceOrbProps) {
  const clamped = Math.max(0, Math.min(1, volume));
  const scale = 1 + clamped * 0.22;
  const ringScale = 1.12 + clamped * 0.35;
  const active =
    state === 'listening' ||
    state === 'userSpeaking' ||
    state === 'speaking' ||
    state === 'thinking' ||
    state === 'transcribing';

  return (
    <div
      className={cn(
        'relative flex items-center justify-center select-none',
        SIZE_CLASS[size],
        className
      )}
      aria-label={`Voice status: ${state}`}
    >
      {/* Outer reactive halo */}
      <div
        className={cn(
          'absolute inset-0 rounded-full bg-linear-to-tr opacity-25 blur-xl transition-transform duration-150',
          getOrbColorClass(state),
          active && 'animate-pulse'
        )}
        style={{ transform: `scale(${ringScale})` }}
      />
      {/* Subtle border ring */}
      <div
        className={cn(
          'border-primary/20 absolute inset-1 rounded-full border transition-transform duration-150',
          (state === 'thinking' || state === 'transcribing' || state === 'starting') &&
            'border-primary/50 animate-spin'
        )}
        style={{ transform: `scale(${1 + clamped * 0.12})` }}
      />
      {/* Core gradient sphere */}
      <div
        className={cn(
          'relative size-[76%] rounded-full bg-linear-to-br shadow-lg transition-transform duration-100',
          getOrbColorClass(state)
        )}
        style={{ transform: `scale(${scale})` }}
      >
        <div className='bg-background/25 absolute top-[14%] left-[18%] size-[34%] rounded-full blur-sm' />
      </div>
    </div>
  );
}
