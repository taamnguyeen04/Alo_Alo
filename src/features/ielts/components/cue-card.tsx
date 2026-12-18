'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { Icons } from '@/components/icons';
import type { IeltsCueCard } from '../schemas';

interface CueCardProps {
  cueCard: IeltsCueCard;
  isPrep: boolean;
  remainingMs: number | null;
  onStartSpeakingNow?: () => void;
}

export function CueCard({ cueCard, isPrep, remainingMs, onStartSpeakingNow }: CueCardProps) {
  const [notes, setNotes] = useState('');
  const secLeft = remainingMs !== null ? Math.ceil(remainingMs / 1000) : 0;
  const pct = remainingMs !== null ? Math.min(100, Math.round((remainingMs / 60_000) * 100)) : 0;

  return (
    <Card className='border-primary/30'>
      <CardHeader>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <CardTitle className='text-base'>Part 2 Cue Card</CardTitle>
          {isPrep && (
            <Badge variant='secondary' className='gap-1 tabular-nums'>
              <Icons.clock className='size-3.5' />
              Prep: {secLeft}s
            </Badge>
          )}
        </div>
        <CardDescription>
          {isPrep
            ? 'You have 1 minute to prepare brief bullet notes. Click Start now if you are ready early.'
            : 'Keep your notes visible while speaking for 1 to 2 minutes.'}
        </CardDescription>
      </CardHeader>
      <CardContent className='space-y-4'>
        <div className='bg-muted/40 space-y-2 rounded-lg border p-4'>
          <p className='text-sm font-semibold'>{cueCard.title}</p>
          <p className='text-muted-foreground text-xs'>You should say:</p>
          <ul className='list-disc space-y-1 pl-5 text-sm'>
            {cueCard.bullets.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
          <p className='pt-1 text-sm font-medium'>{cueCard.explain}</p>
        </div>

        {isPrep && (
          <div className='space-y-2'>
            <Progress value={pct} className='h-1.5' />
            <div className='flex justify-end'>
              {onStartSpeakingNow && (
                <Button size='sm' onClick={onStartSpeakingNow}>
                  <Icons.mic className='mr-1.5 size-3.5' />
                  Start Speaking Now
                </Button>
              )}
            </div>
          </div>
        )}

        <div className='space-y-1.5'>
          <p className='text-muted-foreground text-xs font-medium'>Your Preparation Notes</p>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={4}
            placeholder='Jot down quick keywords, examples, and structure...'
          />
        </div>
      </CardContent>
    </Card>
  );
}
