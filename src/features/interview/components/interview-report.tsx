'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Icons } from '@/components/icons';
import { cn } from '@/lib/utils';
import type { InterviewConfig, InterviewQuestion, InterviewReport } from '../schemas';

interface InterviewReportViewProps {
  report: InterviewReport;
  questions: InterviewQuestion[];
  config?: InterviewConfig;
  turnsByQuestion?: Record<string, Array<{ role: string; text: string }>>;
}

export function InterviewReportView({
  report,
  questions,
  config,
  turnsByQuestion
}: InterviewReportViewProps) {
  const router = useRouter();
  const [creatingRetry, setCreatingRetry] = useState(false);

  const weakQuestions = questions.filter((q) => {
    const score = report.perQuestion.find((p) => p.questionId === q.id)?.technicalScore ?? 0;
    return score < 6;
  });

  const handlePracticeWeak = async () => {
    if (!config || weakQuestions.length === 0) return;
    setCreatingRetry(true);
    try {
      const res = await fetch('/api/rooms/interview/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: { ...config, questionCount: Math.max(3, weakQuestions.length) },
          title: `Weak Questions Drill (${weakQuestions.length} Qs)`,
          customQuestions: weakQuestions
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Failed to create retry session');
      router.push(`/dashboard/interview/session/${data.sessionId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to start weak-question drill');
    } finally {
      setCreatingRetry(false);
    }
  };

  return (
    <div className='space-y-6'>
      {/* Dual-Axis Summary */}
      <div className='grid gap-4 md:grid-cols-2'>
        <Card>
          <CardHeader className='pb-2'>
            <CardDescription>Axis 1 · Technical Knowledge</CardDescription>
            <CardTitle className='text-3xl tabular-nums'>
              {report.overall.technical.toFixed(1)}{' '}
              <span className='text-muted-foreground text-base font-normal'>/ 10</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Progress value={report.overall.technical * 10} className='h-2' />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className='pb-2'>
            <CardDescription>Axis 2 · English Communication</CardDescription>
            <CardTitle className='text-3xl tabular-nums'>
              {report.overall.english.toFixed(1)}{' '}
              <span className='text-muted-foreground text-base font-normal'>/ 10</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Progress value={report.overall.english * 10} className='h-2' />
          </CardContent>
        </Card>
      </div>

      {/* Strengths & Improvements */}
      <div className='grid gap-4 md:grid-cols-2'>
        <Card>
          <CardHeader>
            <CardTitle className='flex items-center gap-2 text-base'>
              <Icons.circleCheck className='size-4' />
              Top Strengths
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className='list-disc space-y-1.5 pl-5 text-sm'>
              {report.overall.strengths.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className='flex items-center gap-2 text-base'>
              <Icons.trendingUp className='size-4' />
              Key Improvements
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className='list-disc space-y-1.5 pl-5 text-sm'>
              {report.overall.improvements.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Action Bar */}
      <div className='flex flex-wrap items-center gap-2'>
        <Link
          href='/dashboard/interview'
          className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
        >
          New Interview
        </Link>
        {config && weakQuestions.length > 0 && (
          <Button size='sm' onClick={handlePracticeWeak} disabled={creatingRetry}>
            {creatingRetry ? (
              <Icons.spinner className='mr-1.5 size-3.5 animate-spin' />
            ) : (
              <Icons.refresh className='mr-1.5 size-3.5' />
            )}
            Practice again with weak questions ({weakQuestions.length})
          </Button>
        )}
      </div>

      {/* Per-Question Accordion */}
      <Card>
        <CardHeader>
          <CardTitle className='text-base'>Question-by-Question Breakdown</CardTitle>
          <CardDescription>
            Compare your answer against expected key points, model answer, and smoother English
            phrasings.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Accordion className='w-full'>
            {report.perQuestion.map((pq, idx) => {
              const q = questions.find((item) => item.id === pq.questionId);
              const qTurns = turnsByQuestion?.[pq.questionId] ?? [];
              return (
                <AccordionItem key={pq.questionId} value={pq.questionId}>
                  <AccordionTrigger className='gap-3'>
                    <div className='flex flex-1 flex-wrap items-center gap-2 text-left'>
                      <span className='font-semibold'>Q{idx + 1}.</span>
                      <span className='flex-1'>{q?.question || pq.questionId}</span>
                      <Badge variant='secondary'>Tech {pq.technicalScore}/10</Badge>
                      <Badge variant='outline'>EN {pq.englishScore}/10</Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className='space-y-4 pt-2'>
                    {qTurns.length > 0 && (
                      <div className='bg-muted/30 space-y-1 rounded-lg border p-3 text-xs'>
                        <p className='text-muted-foreground font-medium uppercase'>
                          Your Transcript
                        </p>
                        {qTurns.map((t, ti) => (
                          <p key={ti}>
                            <span className='font-semibold'>
                              {t.role === 'user' ? 'You' : 'Interviewer'}:
                            </span>{' '}
                            {t.text}
                          </p>
                        ))}
                      </div>
                    )}

                    <div className='grid gap-3 md:grid-cols-2'>
                      <div className='rounded-lg border p-3 text-sm'>
                        <p className='mb-1.5 text-xs font-semibold uppercase'>Covered Key Points</p>
                        {pq.coveredKeyPoints.length > 0 ? (
                          <ul className='list-disc space-y-1 pl-4 text-xs'>
                            {pq.coveredKeyPoints.map((kp, i) => (
                              <li key={i}>{kp}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className='text-muted-foreground text-xs'>None detected.</p>
                        )}
                      </div>
                      <div className='rounded-lg border p-3 text-sm'>
                        <p className='mb-1.5 text-xs font-semibold uppercase'>Missing Key Points</p>
                        {pq.missingKeyPoints.length > 0 ? (
                          <ul className='list-disc space-y-1 pl-4 text-xs'>
                            {pq.missingKeyPoints.map((kp, i) => (
                              <li key={i}>{kp}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className='text-muted-foreground text-xs'>
                            All expected key points covered!
                          </p>
                        )}
                      </div>
                    </div>

                    <div className='bg-muted/40 rounded-lg border p-3 text-sm'>
                      <p className='text-muted-foreground mb-1 text-xs font-semibold uppercase'>
                        Concise Model Answer
                      </p>
                      <p className='leading-relaxed'>{pq.modelAnswer}</p>
                    </div>

                    <div className='space-y-2 rounded-lg border p-3 text-sm'>
                      <p className='text-muted-foreground text-xs font-semibold uppercase'>
                        English Feedback
                      </p>
                      <p className='text-sm'>{pq.englishNotes}</p>
                      {pq.betterPhrasings.length > 0 && (
                        <div className='space-y-1.5 pt-1'>
                          {pq.betterPhrasings.map((bp, i) => (
                            <div key={i} className='bg-muted/30 rounded p-2 text-xs'>
                              <p className='text-muted-foreground line-through'>{bp.original}</p>
                              <p className='text-foreground font-medium'>→ {bp.improved}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        </CardContent>
      </Card>
    </div>
  );
}
