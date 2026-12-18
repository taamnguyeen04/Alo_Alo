'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Icons } from '@/components/icons';
import { formatDuration } from '@/features/voice/components/session-toolbar';

interface LongTurnTimerProps {
  remainingMs: number;
  bufferedSegments: number;
  onFinishEarly: () => void;
}

export function LongTurnTimer({
  remainingMs,
  bufferedSegments,
  onFinishEarly
}: LongTurnTimerProps) {
  const secLeft = Math.ceil(remainingMs / 1000);
  const elapsedPct = Math.min(100, Math.round(((120_000 - remainingMs) / 120_000) * 100));
  const warning = secLeft <= 15;

  return (
    <div className='bg-card space-y-3 rounded-xl border p-4'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div className='flex items-center gap-2'>
          <Badge variant={warning ? 'destructive' : 'default'} className='gap-1.5 tabular-nums'>
            <Icons.clock className='size-3.5' />
            Time left: {formatDuration(secLeft)}
          </Badge>
          <span className='text-muted-foreground text-xs'>
            Long-turn active (pauses will NOT cut you off · {bufferedSegments} segments captured)
          </span>
        </div>
        <Button size='sm' variant='secondary' onClick={onFinishEarly}>
          <Icons.check className='mr-1.5 size-3.5' />
          Done Speaking
        </Button>
      </div>
      <Progress value={elapsedPct} className='h-2' />
      {warning && (
        <p className='text-destructive text-xs font-medium'>
          Less than 15 seconds remaining — start wrapping up your final point.
        </p>
      )}
    </div>
  );
}
