'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import type { TranscriptItem } from '../engine/types';

interface TranscriptViewProps {
  items: TranscriptItem[];
  emptyText?: string;
  className?: string;
}

export function TranscriptView({
  items,
  emptyText = 'Transcript will appear here as you speak.',
  className
}: TranscriptViewProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (items.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [items.length]);

  return (
    <div
      className={cn(
        'bg-muted/20 flex flex-col gap-3 overflow-y-auto rounded-lg border p-4',
        className
      )}
    >
      {items.length === 0 ? (
        <p className='text-muted-foreground my-auto text-center text-sm'>{emptyText}</p>
      ) : (
        items.map((item) => (
          <div
            key={item.id}
            className={cn(
              'flex flex-col gap-1',
              item.role === 'user' ? 'items-end' : 'items-start'
            )}
          >
            <div
              className={cn(
                'max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed',
                item.role === 'user'
                  ? 'bg-primary text-primary-foreground'
                  : item.role === 'system'
                    ? 'bg-muted text-muted-foreground text-xs italic'
                    : 'bg-background text-foreground border'
              )}
            >
              {item.text || '...'}
            </div>
            {item.metrics && item.metrics.wordCount > 0 && (
              <span className='text-muted-foreground px-1 text-[11px]'>
                {item.metrics.wordCount} words
                {item.metrics.wpm > 0 ? ` · ${item.metrics.wpm} wpm` : ''}
                {item.metrics.longPauses > 0 ? ` · ${item.metrics.longPauses} pauses` : ''}
              </span>
            )}
          </div>
        ))
      )}
      <div ref={bottomRef} />
    </div>
  );
}
