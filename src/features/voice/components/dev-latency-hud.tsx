'use client';

import { Badge } from '@/components/ui/badge';
import type { TurnLatency } from '../engine/types';

interface DevLatencyHudProps {
  latencies: TurnLatency[];
}

export function DevLatencyHud({ latencies }: DevLatencyHudProps) {
  if (process.env.NODE_ENV !== 'development' || latencies.length === 0) {
    return null;
  }

  const latest = latencies[latencies.length - 1]!;
  const avgTotal = Math.round(
    latencies.reduce((acc, item) => acc + item.totalMs, 0) / latencies.length
  );

  return (
    <div className='bg-muted/40 flex flex-wrap items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-[11px]'>
      <Badge variant='outline' className='text-[10px]'>
        DEV HUD ({latencies.length})
      </Badge>
      <span>STT: {latest.sttMs}ms</span>
      <span>LLM: {latest.llmMs}ms</span>
      <span>TTS: {latest.ttsMs}ms</span>
      <span className='font-semibold'>Total: {latest.totalMs}ms</span>
      <span className='text-muted-foreground'>Avg: {avgTotal}ms</span>
    </div>
  );
}
