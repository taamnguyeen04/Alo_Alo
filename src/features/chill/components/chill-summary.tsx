'use client';

import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Icons } from '@/components/icons';
import { cn } from '@/lib/utils';
import type { ChillSummary } from '../schemas';

interface ChillSummaryViewProps {
  summary: ChillSummary;
  onNewSession?: () => void;
}

export function ChillSummaryView({ summary, onNewSession }: ChillSummaryViewProps) {
  return (
    <div className='space-y-4'>
      <Card>
        <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-3'>
          <div>
            <CardTitle className='flex items-center gap-2 text-base'>
              <Icons.sparkles className='size-4' />
              Session Summary
            </CardTitle>
            <CardDescription>{summary.encouragement}</CardDescription>
          </div>
          <div className='flex items-center gap-2'>
            <Link
              href='/dashboard/vocab'
              className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
            >
              <Icons.book className='mr-1.5 size-3.5' />
              Vocabulary
            </Link>
            {onNewSession && (
              <Button size='sm' onClick={onNewSession}>
                <Icons.coffee className='mr-1.5 size-3.5' />
                New Chill Session
              </Button>
            )}
          </div>
        </CardHeader>
        {summary.highlights.length > 0 && (
          <CardContent className='pt-0'>
            <p className='text-muted-foreground mb-2 text-xs font-medium uppercase'>Highlights</p>
            <ul className='list-disc space-y-1 pl-5 text-sm'>
              {summary.highlights.map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
          </CardContent>
        )}
      </Card>

      {summary.mistakes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className='text-base'>Phrasing & Mistake Notes</CardTitle>
            <CardDescription>
              Natural ways to express what you tried to say during the chat.
            </CardDescription>
          </CardHeader>
          <CardContent className='space-y-3'>
            {summary.mistakes.map((m, idx) => (
              <div key={idx} className='bg-muted/30 space-y-1.5 rounded-lg border p-3 text-sm'>
                <div className='flex items-center justify-between gap-2'>
                  <span className='text-muted-foreground line-through'>{m.said}</span>
                  <Badge variant='outline' className='text-[11px] capitalize'>
                    {m.type}
                  </Badge>
                </div>
                <p className='text-foreground font-medium'>→ {m.better}</p>
                <p className='text-muted-foreground text-xs'>{m.why}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {summary.newWords.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className='text-base'>
              Saved to Vocabulary ({summary.newWords.length})
            </CardTitle>
            <CardDescription>
              Automatically added to your personal vocabulary notebook.
            </CardDescription>
          </CardHeader>
          <CardContent className='grid gap-3 sm:grid-cols-2'>
            {summary.newWords.map((w, idx) => (
              <div key={idx} className='rounded-lg border p-3 text-sm'>
                <p className='font-semibold'>{w.term}</p>
                <p className='text-muted-foreground text-xs'>{w.meaning}</p>
                <p className='mt-1.5 text-xs italic'>&ldquo;{w.example}&rdquo;</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
