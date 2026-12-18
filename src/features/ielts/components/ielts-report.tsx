'use client';

import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Icons } from '@/components/icons';
import { cn } from '@/lib/utils';
import type { IeltsStoredEvaluation } from '../schemas';
import { PronunciationPanel } from './pronunciation-panel';

interface IeltsReportViewProps {
  report: IeltsStoredEvaluation;
  sessionId?: string;
}

export function IeltsReportView({ report: initialReport, sessionId }: IeltsReportViewProps) {
  const [report, setReport] = useState<IeltsStoredEvaluation>(initialReport);
  const [reassessing, setReassessing] = useState(false);

  const hasAcousticPronunciation = Boolean(report.pronunciationAssessment);

  const handleRerunPronunciation = async () => {
    if (!sessionId) return;
    setReassessing(true);
    try {
      const res = await fetch('/api/voice/pronunciation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || `Pronunciation check failed (${res.status})`);
      }
      if (data.report) {
        setReport(data.report as IeltsStoredEvaluation);
      }
      toast.success('Đã cập nhật kết quả chấm phát âm.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể chấm phát âm.');
    } finally {
      setReassessing(false);
    }
  };

  const criteriaList = [
    {
      key: 'fluencyCoherence',
      label: 'Fluency & Coherence',
      data: report.criteria.fluencyCoherence,
      confidenceBadge: null
    },
    {
      key: 'lexicalResource',
      label: 'Lexical Resource',
      data: report.criteria.lexicalResource,
      confidenceBadge: null
    },
    {
      key: 'grammaticalRangeAccuracy',
      label: 'Grammatical Range & Accuracy',
      data: report.criteria.grammaticalRangeAccuracy,
      confidenceBadge: null
    },
    {
      key: 'pronunciation',
      label: 'Pronunciation',
      data: report.criteria.pronunciation,
      confidenceBadge: hasAcousticPronunciation
        ? report.pronunciationAssessment?.provider === 'azure-speech'
          ? 'Audio verified (Azure Speech)'
          : 'Audio assessed (OpenRouter)'
        : 'Estimated from transcript — low confidence'
    }
  ] as const;

  return (
    <div className='space-y-6'>
      {/* Overall Band Banner */}
      <Card>
        <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-4'>
          <div className='space-y-1'>
            <div className='flex flex-wrap items-center gap-2'>
              <CardTitle className='text-3xl tabular-nums'>
                Band {report.overallBand.toFixed(1)}
              </CardTitle>
              <Badge variant='secondary'>AI Estimate</Badge>
              {hasAcousticPronunciation && (
                <Badge variant='outline'>Audio Pronunciation Included</Badge>
              )}
            </div>
            <CardDescription>{report.summary}</CardDescription>
          </div>
          <div className='flex items-center gap-2'>
            <Link
              href='/dashboard/vocab'
              className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
            >
              <Icons.book className='mr-1.5 size-3.5' />
              Vocabulary
            </Link>
            <Link href='/dashboard/ielts' className={cn(buttonVariants({ size: 'sm' }))}>
              <Icons.school className='mr-1.5 size-3.5' />
              New Mock Test
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          <div className='grid gap-3 rounded-lg border p-3 text-xs sm:grid-cols-4'>
            <div>
              <p className='text-muted-foreground'>Speech Rate</p>
              <p className='text-sm font-semibold tabular-nums'>
                {report.objectiveMetrics.avgWpm} WPM
              </p>
            </div>
            <div>
              <p className='text-muted-foreground'>Long Pauses (&ge;1s)</p>
              <p className='text-sm font-semibold tabular-nums'>
                {report.objectiveMetrics.totalLongPauses}
              </p>
            </div>
            <div>
              <p className='text-muted-foreground'>Avg Words / Turn</p>
              <p className='text-sm font-semibold tabular-nums'>
                {report.objectiveMetrics.avgWordsPerTurn}
              </p>
            </div>
            <div>
              <p className='text-muted-foreground'>Part 2 Duration</p>
              <p className='text-sm font-semibold tabular-nums'>
                {report.objectiveMetrics.part2DurationSec}s
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue='criteria' className='space-y-4'>
        <TabsList>
          <TabsTrigger value='criteria'>Band Breakdown</TabsTrigger>
          <TabsTrigger value='pronunciation'>
            Pronunciation
            {report.pronunciationAssessment
              ? ` (${report.pronunciationAssessment.overallScore}%)`
              : ''}
          </TabsTrigger>
          <TabsTrigger value='samples'>Corrections &amp; Samples</TabsTrigger>
        </TabsList>

        <TabsContent value='criteria' className='space-y-6'>
          {/* 4 Criteria Grid */}
          <div className='grid gap-4 md:grid-cols-2'>
            {criteriaList.map(({ key, label, data, confidenceBadge }) => (
              <Card key={key}>
                <CardHeader className='pb-3'>
                  <div className='flex flex-wrap items-center justify-between gap-2'>
                    <CardTitle className='text-base'>{label}</CardTitle>
                    <Badge variant='default' className='tabular-nums'>
                      Band {data.band}
                    </Badge>
                  </div>
                  {confidenceBadge && (
                    <Badge
                      variant={hasAcousticPronunciation ? 'secondary' : 'outline'}
                      className='w-fit text-[11px]'
                    >
                      {confidenceBadge}
                    </Badge>
                  )}
                  <Progress value={(data.band / 9) * 100} className='mt-2 h-1.5' />
                </CardHeader>
                <CardContent className='space-y-3 text-sm'>
                  <p className='leading-relaxed'>{data.justification}</p>

                  <div className='space-y-1'>
                    <p className='text-muted-foreground text-xs font-semibold uppercase'>
                      Evidence from Transcript
                    </p>
                    <ul className='space-y-1 text-xs'>
                      {data.evidence.map((quote, idx) => (
                        <li key={idx} className='bg-muted/40 rounded border-l-2 px-2.5 py-1 italic'>
                          &ldquo;{quote}&rdquo;
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className='space-y-1'>
                    <p className='text-muted-foreground text-xs font-semibold uppercase'>
                      How to Reach the Next Band
                    </p>
                    <ul className='list-disc space-y-1 pl-4 text-xs'>
                      {data.nextSteps.map((step, idx) => (
                        <li key={idx}>{step}</li>
                      ))}
                    </ul>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value='pronunciation'>
          <PronunciationPanel
            assessment={report.pronunciationAssessment}
            onRerun={sessionId ? handleRerunPronunciation : undefined}
            rerunning={reassessing}
          />
        </TabsContent>

        <TabsContent value='samples' className='space-y-6'>
          {/* Corrected Transcript */}
          {report.correctedTranscript.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className='text-base'>Corrected Transcript Highlights</CardTitle>
                <CardDescription>
                  Direct comparison between what you said and smoother natural English.
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-3'>
                {report.correctedTranscript.map((item, idx) => (
                  <div key={idx} className='space-y-1.5 rounded-lg border p-3 text-sm'>
                    <Badge variant='outline' className='text-[10px] uppercase'>
                      {item.part}
                    </Badge>
                    <p className='bg-destructive/10 text-destructive rounded px-2 py-1 text-xs line-through'>
                      {item.original}
                    </p>
                    <p className='bg-primary/10 text-foreground rounded px-2 py-1 text-xs font-medium'>
                      {item.corrected}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Useful Expressions */}
          {report.usefulExpressions.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className='text-base'>
                  Topic-Relevant Expressions ({report.usefulExpressions.length})
                </CardTitle>
                <CardDescription>Saved automatically to your Vocabulary notebook.</CardDescription>
              </CardHeader>
              <CardContent className='grid gap-3 sm:grid-cols-2'>
                {report.usefulExpressions.map((expr, idx) => (
                  <div key={idx} className='rounded-lg border p-3 text-sm'>
                    <p className='font-semibold'>{expr.expression}</p>
                    <p className='text-muted-foreground text-xs'>{expr.meaning}</p>
                    <p className='mt-1 text-xs italic'>&ldquo;{expr.example}&rdquo;</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Band 7+ Sample Answers */}
          <Card>
            <CardHeader>
              <CardTitle className='text-base'>Concise Band 7+ Sample Answers</CardTitle>
            </CardHeader>
            <CardContent className='space-y-4 text-sm'>
              <div className='bg-muted/30 space-y-1 rounded-lg border p-3'>
                <p className='text-muted-foreground text-xs font-semibold uppercase'>
                  Part 1 · {report.sampleAnswers.part1.question}
                </p>
                <p className='leading-relaxed'>{report.sampleAnswers.part1.answer}</p>
              </div>
              <div className='bg-muted/30 space-y-1 rounded-lg border p-3'>
                <p className='text-muted-foreground text-xs font-semibold uppercase'>
                  Part 2 Cue Card Sample
                </p>
                <p className='leading-relaxed whitespace-pre-line'>{report.sampleAnswers.part2}</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
