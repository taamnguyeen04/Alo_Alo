'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Icons } from '@/components/icons';
import { AlertModal } from '@/components/modal/alert-modal';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ChillSummaryView } from '@/features/chill/components/chill-summary';
import type { ChillSummary } from '@/features/chill/schemas';
import { IeltsReportView } from '@/features/ielts/components/ielts-report';
import type { IeltsStoredEvaluation } from '@/features/ielts/schemas';
import { InterviewReportView } from '@/features/interview/components/interview-report';
import type {
  InterviewConfig,
  InterviewQuestion,
  InterviewReport
} from '@/features/interview/schemas';
import { cn } from '@/lib/utils';
import { historyMutations, historyQueries } from '../api/queries';

interface TurnItem {
  id: string;
  idx: number;
  role: 'user' | 'assistant' | 'system';
  text: string;
  part: string | null;
  audioPath: string | null;
  createdAt: string;
}

interface SessionDetailViewProps {
  session: {
    id: string;
    room: 'chill' | 'interview' | 'ielts';
    title: string | null;
    status: string;
    startedAt: string;
    speakingMs: number;
    costUsd: number;
  };
  turns: TurnItem[];
  chillSummary?: ChillSummary;
  interviewData?: {
    report: InterviewReport;
    questions: InterviewQuestion[];
    config?: InterviewConfig;
    turnsByQuestion: Record<string, Array<{ role: string; text: string }>>;
  };
  ieltsReport?: IeltsStoredEvaluation;
}

export function SessionDetailView({
  session,
  turns,
  chillSummary,
  interviewData,
  ieltsReport
}: SessionDetailViewProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [deleteOpen, setDeleteOpen] = useState(false);

  const deleteMutation = useMutation({
    ...historyMutations.delete(),
    onSuccess: () => {
      toast.success('Đã xóa session.');
      router.push('/dashboard/history');
    },
    onError: () => toast.error('Không thể xóa session.'),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: historyQueries.all() })
  });

  const hasReport = Boolean(chillSummary || interviewData || ieltsReport);

  return (
    <div className='space-y-6'>
      <AlertModal
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate(session.id)}
        loading={deleteMutation.isPending}
      />

      <div className='bg-card flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4'>
        <div className='flex flex-wrap items-center gap-2 text-sm'>
          <Badge variant='secondary' className='capitalize'>
            {session.room === 'ielts' ? 'IELTS' : session.room}
          </Badge>
          <Badge variant='outline' className='capitalize'>
            {session.status}
          </Badge>
          <span className='text-muted-foreground text-xs'>
            {new Date(session.startedAt).toLocaleString()} · {Math.round(session.speakingMs / 1000)}
            s speaking · ${session.costUsd.toFixed(4)}
          </span>
        </div>
        <div className='flex items-center gap-2'>
          <Link
            href='/dashboard/history'
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            Back to History
          </Link>
          <Button
            size='sm'
            variant='destructive'
            onClick={() => setDeleteOpen(true)}
            disabled={deleteMutation.isPending}
          >
            <Icons.trash className='mr-1.5 size-3.5' />
            Delete Session
          </Button>
        </div>
      </div>

      <Tabs defaultValue={hasReport ? 'report' : 'transcript'} className='space-y-4'>
        <TabsList>
          {hasReport && <TabsTrigger value='report'>Evaluation Report</TabsTrigger>}
          <TabsTrigger value='transcript'>Full Transcript ({turns.length})</TabsTrigger>
        </TabsList>

        {hasReport && (
          <TabsContent value='report'>
            {chillSummary && <ChillSummaryView summary={chillSummary} />}
            {interviewData && (
              <InterviewReportView
                report={interviewData.report}
                questions={interviewData.questions}
                config={interviewData.config}
                turnsByQuestion={interviewData.turnsByQuestion}
              />
            )}
            {ieltsReport && <IeltsReportView report={ieltsReport} sessionId={session.id} />}
          </TabsContent>
        )}

        <TabsContent value='transcript'>
          <Card>
            <CardHeader>
              <CardTitle className='text-base'>Transcript &amp; Recordings</CardTitle>
              <CardDescription>
                Audio playback appears on turns where recording storage was enabled.
              </CardDescription>
            </CardHeader>
            <CardContent className='space-y-3'>
              {turns.length === 0 ? (
                <p className='text-muted-foreground text-sm'>No turns recorded.</p>
              ) : (
                turns.map((t) => {
                  const audioFile = t.audioPath ? t.audioPath.split('/').pop() : null;
                  return (
                    <div
                      key={t.id}
                      className={cn(
                        'space-y-2 rounded-lg border p-3 text-sm',
                        t.role === 'user' ? 'bg-primary/5 border-primary/20' : 'bg-muted/30'
                      )}
                    >
                      <div className='flex flex-wrap items-center justify-between gap-2 text-xs'>
                        <span className='font-semibold capitalize'>
                          {t.role === 'user' ? 'You' : 'AI'}
                          {t.part ? ` · ${t.part.toUpperCase()}` : ''}
                        </span>
                        <span className='text-muted-foreground'>
                          {new Date(t.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                      <p className='leading-relaxed'>{t.text}</p>
                      {audioFile && (
                        <audio
                          controls
                          preload='none'
                          src={`/api/recordings/${session.id}/${audioFile}`}
                          className='h-8 w-full max-w-md'
                        >
                          <track kind='captions' />
                        </audio>
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
