'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Icons } from '@/components/icons';
import { cn } from '@/lib/utils';
import type { IeltsTestMode } from '../schemas';

interface RecentIeltsRun {
  id: string;
  title: string | null;
  startedAt: string;
  overallBand: number | null;
}

interface IeltsLobbyProps {
  recentSessions: RecentIeltsRun[];
}

const MODES: Array<{
  mode: IeltsTestMode;
  title: string;
  duration: string;
  description: string;
}> = [
  {
    mode: 'full',
    title: 'Full Mock Test (Parts 1 + 2 + 3)',
    duration: '11–14 min',
    description:
      'Authentic 3-part speaking exam: familiar intro topics, 1-min prep + 2-min cue card long turn, and Part 3 abstract discussion.'
  },
  {
    mode: 'part1',
    title: 'Part 1 Drill',
    duration: '4–5 min',
    description:
      'Practice crisp, natural answers to core work/study/hometown and 2 everyday topics.'
  },
  {
    mode: 'part2',
    title: 'Part 2 Cue Card Drill',
    duration: '3–4 min',
    description:
      '1-minute note prep + 2-minute continuous long-turn speaking + rounding-off question.'
  },
  {
    mode: 'part3',
    title: 'Part 3 Discussion Drill',
    duration: '4–5 min',
    description:
      'Two-way analytical discussion with neutral examiner follow-ups pushing for reasoning.'
  }
];

export function IeltsLobby({ recentSessions }: IeltsLobbyProps) {
  const router = useRouter();
  const [startingMode, setStartingMode] = useState<IeltsTestMode | null>(null);

  const handleStart = async (mode: IeltsTestMode) => {
    setStartingMode(mode);
    try {
      const res = await fetch('/api/rooms/ielts/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || 'Failed to start IELTS mock');
      }
      router.push(`/dashboard/ielts/session/${data.sessionId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to start IELTS mock');
      setStartingMode(null);
    }
  };

  return (
    <div className='space-y-6'>
      <div className='grid gap-4 md:grid-cols-2'>
        {MODES.map((item) => (
          <Card key={item.mode} className='flex flex-col justify-between'>
            <CardHeader>
              <div className='flex items-center justify-between gap-2'>
                <CardTitle className='text-base'>{item.title}</CardTitle>
                <Badge variant='outline'>{item.duration}</Badge>
              </div>
              <CardDescription>{item.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                className='w-full'
                variant={item.mode === 'full' ? 'default' : 'secondary'}
                disabled={startingMode !== null}
                onClick={() => void handleStart(item.mode)}
              >
                {startingMode === item.mode ? (
                  <Icons.spinner className='mr-1.5 size-4 animate-spin' />
                ) : (
                  <Icons.school className='mr-1.5 size-4' />
                )}
                Start {item.mode === 'full' ? 'Full Mock' : item.title}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className='text-base'>Recent IELTS Mock Tests</CardTitle>
          <CardDescription>
            Cue cards from your last 10 tests are automatically excluded so every mock stays fresh.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {recentSessions.length === 0 ? (
            <p className='text-muted-foreground text-sm'>
              No completed IELTS Speaking tests yet. Start your first mock above!
            </p>
          ) : (
            <div className='divide-y'>
              {recentSessions.map((s) => (
                <div
                  key={s.id}
                  className='flex flex-wrap items-center justify-between gap-2 py-2.5'
                >
                  <div>
                    <p className='text-sm font-medium'>{s.title || 'IELTS Speaking Mock'}</p>
                    <p className='text-muted-foreground text-xs'>
                      {new Date(s.startedAt).toLocaleString()}
                    </p>
                  </div>
                  <div className='flex items-center gap-2'>
                    {s.overallBand !== null && (
                      <Badge variant='secondary'>Est. Band {s.overallBand.toFixed(1)}</Badge>
                    )}
                    <Link
                      href={`/dashboard/ielts/report/${s.id}`}
                      className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                    >
                      View Report
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
