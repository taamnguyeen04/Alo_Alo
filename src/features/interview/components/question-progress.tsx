'use client';

import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import type { InterviewQuestion } from '../schemas';

interface QuestionProgressProps {
  index: number;
  total: number;
  question: InterviewQuestion | null;
  followUpsUsed: number;
  maxFollowUps: number;
}

export function QuestionProgress({
  index,
  total,
  question,
  followUpsUsed,
  maxFollowUps
}: QuestionProgressProps) {
  const currentNum = Math.min(index + 1, Math.max(total, 1));
  const pct = total > 0 ? Math.min(100, Math.round((currentNum / total) * 100)) : 0;

  return (
    <div className='bg-card space-y-2.5 rounded-xl border p-4'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div className='flex flex-wrap items-center gap-2'>
          <span className='text-sm font-semibold'>
            Question {currentNum} / {total}
          </span>
          {question && (
            <>
              <Badge variant='secondary'>{question.topic}</Badge>
              <Badge variant='outline' className='capitalize'>
                {question.difficulty}
              </Badge>
              <Badge variant='outline' className='capitalize'>
                {question.type}
              </Badge>
            </>
          )}
        </div>
        <span className='text-muted-foreground text-xs'>
          Follow-ups: {followUpsUsed} / {maxFollowUps}
        </span>
      </div>
      <Progress value={pct} className='h-1.5' />
      {question && <p className='text-foreground pt-1 text-sm font-medium'>{question.question}</p>}
    </div>
  );
}
