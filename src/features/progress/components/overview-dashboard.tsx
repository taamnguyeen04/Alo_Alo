'use client';

import Link from 'next/link';
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import { Icons } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig
} from '@/components/ui/chart';
import { cn } from '@/lib/utils';
import type { OverviewAnalytics } from '../api/data';

const SPEAKING_CHART_CONFIG = {
  chill: { label: 'Chill Room', color: 'var(--chart-1)' },
  interview: { label: 'Interview', color: 'var(--chart-2)' },
  ielts: { label: 'IELTS', color: 'var(--chart-3)' }
} satisfies ChartConfig;

const IELTS_CHART_CONFIG = {
  overall: { label: 'Overall Band', color: 'var(--chart-1)' },
  fluency: { label: 'Fluency', color: 'var(--chart-2)' },
  lexical: { label: 'Lexical', color: 'var(--chart-3)' },
  grammar: { label: 'Grammar', color: 'var(--chart-4)' },
  pronunciation: { label: 'Pronunciation', color: 'var(--chart-5)' }
} satisfies ChartConfig;

const INTERVIEW_CHART_CONFIG = {
  avgTechnical: { label: 'Avg Technical (0–10)', color: 'var(--chart-2)' }
} satisfies ChartConfig;

export function OverviewDashboard({ data }: { data: OverviewAnalytics }) {
  const { kpis } = data;

  return (
    <div className='space-y-6'>
      {/* KPI Row */}
      <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-5'>
        <Card>
          <CardHeader className='pb-2'>
            <CardDescription className='flex items-center gap-1.5'>
              <Icons.clock className='size-3.5' /> Speaking (7 days)
            </CardDescription>
            <CardTitle className='text-2xl tabular-nums'>
              {kpis.speakingMinutesThisWeek} min
            </CardTitle>
          </CardHeader>
          <CardContent className='text-muted-foreground text-xs'>
            {kpis.totalSessions} total sessions logged
          </CardContent>
        </Card>

        <Card>
          <CardHeader className='pb-2'>
            <CardDescription className='flex items-center gap-1.5'>
              <Icons.sparkles className='size-3.5' /> Active Streak
            </CardDescription>
            <CardTitle className='text-2xl tabular-nums'>
              {kpis.streakDays} {kpis.streakDays === 1 ? 'day' : 'days'}
            </CardTitle>
          </CardHeader>
          <CardContent className='text-muted-foreground text-xs'>
            Consecutive practice days (VN time)
          </CardContent>
        </Card>

        <Card>
          <CardHeader className='pb-2'>
            <CardDescription className='flex items-center gap-1.5'>
              <Icons.school className='size-3.5' /> Latest IELTS Band
            </CardDescription>
            <CardTitle className='text-2xl tabular-nums'>
              {kpis.latestIeltsBand !== null ? kpis.latestIeltsBand.toFixed(1) : '—'}
            </CardTitle>
          </CardHeader>
          <CardContent className='text-muted-foreground text-xs'>
            AI estimated speaking band
          </CardContent>
        </Card>

        <Card>
          <CardHeader className='pb-2'>
            <CardDescription className='flex items-center gap-1.5'>
              <Icons.briefcase className='size-3.5' /> Avg Interview Score
            </CardDescription>
            <CardTitle className='text-2xl tabular-nums'>
              {kpis.avgInterviewScore !== null ? `${kpis.avgInterviewScore.toFixed(1)}/10` : '—'}
            </CardTitle>
          </CardHeader>
          <CardContent className='text-muted-foreground text-xs'>
            Combined Technical &amp; English
          </CardContent>
        </Card>

        <Card>
          <CardHeader className='pb-2'>
            <CardDescription className='flex items-center gap-1.5'>
              <Icons.creditCard className='size-3.5' /> Month Cost
            </CardDescription>
            <CardTitle className='font-mono text-2xl tabular-nums'>
              ${kpis.monthCostUsd.toFixed(4)}
            </CardTitle>
          </CardHeader>
          <CardContent className='text-muted-foreground text-xs'>
            OpenRouter tracked usage
          </CardContent>
        </Card>
      </div>

      {/* Quick Start Actions */}
      <div className='flex flex-wrap gap-2'>
        <Link href='/dashboard/chill' className={cn(buttonVariants({ size: 'sm' }))}>
          <Icons.coffee className='mr-1.5 size-3.5' /> Start Chill
        </Link>
        <Link
          href='/dashboard/interview'
          className={cn(buttonVariants({ variant: 'secondary', size: 'sm' }))}
        >
          <Icons.briefcase className='mr-1.5 size-3.5' /> New AI Interview
        </Link>
        <Link
          href='/dashboard/ielts'
          className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
        >
          <Icons.school className='mr-1.5 size-3.5' /> IELTS Mock
        </Link>
      </div>

      {/* Speaking Minutes 14-day Stacked Bar */}
      <Card>
        <CardHeader>
          <CardTitle className='text-base'>Daily Speaking Minutes (Last 14 Days)</CardTitle>
          <CardDescription>Stacked by Chill Room, Interview Room and IELTS Room.</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={SPEAKING_CHART_CONFIG} className='h-64 w-full'>
            <BarChart data={data.dailySpeaking14d}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey='label' tickLine={false} axisLine={false} />
              <YAxis tickLine={false} axisLine={false} width={36} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey='chill' stackId='a' fill='var(--color-chill)' radius={[0, 0, 0, 0]} />
              <Bar
                dataKey='interview'
                stackId='a'
                fill='var(--color-interview)'
                radius={[0, 0, 0, 0]}
              />
              <Bar dataKey='ielts' stackId='a' fill='var(--color-ielts)' radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>

      {/* IELTS Trend + Interview by Topic */}
      <div className='grid gap-6 lg:grid-cols-2'>
        <Card>
          <CardHeader>
            <CardTitle className='text-base'>IELTS Band Trend</CardTitle>
            <CardDescription>Overall and 4 criteria across mock tests.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.ieltsTrend.length === 0 ? (
              <p className='text-muted-foreground py-12 text-center text-sm'>
                Complete an IELTS mock test to see your band progression chart.
              </p>
            ) : (
              <ChartContainer config={IELTS_CHART_CONFIG} className='h-64 w-full'>
                <LineChart data={data.ieltsTrend}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey='date' tickLine={false} axisLine={false} />
                  <YAxis domain={[0, 9]} tickLine={false} axisLine={false} width={32} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Line
                    type='monotone'
                    dataKey='overall'
                    stroke='var(--color-overall)'
                    strokeWidth={2.5}
                  />
                  <Line
                    type='monotone'
                    dataKey='fluency'
                    stroke='var(--color-fluency)'
                    strokeWidth={1.5}
                  />
                  <Line
                    type='monotone'
                    dataKey='lexical'
                    stroke='var(--color-lexical)'
                    strokeWidth={1.5}
                  />
                  <Line
                    type='monotone'
                    dataKey='grammar'
                    stroke='var(--color-grammar)'
                    strokeWidth={1.5}
                  />
                  <Line
                    type='monotone'
                    dataKey='pronunciation'
                    stroke='var(--color-pronunciation)'
                    strokeWidth={1.5}
                  />
                </LineChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className='text-base'>Interview Technical Score by Topic</CardTitle>
            <CardDescription>
              Average technical score (0–10) grouped by AI/ML topic.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.interviewByTopic.length === 0 ? (
              <p className='text-muted-foreground py-12 text-center text-sm'>
                Complete an AI technical interview to see your topic strengths &amp; gaps.
              </p>
            ) : (
              <ChartContainer config={INTERVIEW_CHART_CONFIG} className='h-64 w-full'>
                <BarChart data={data.interviewByTopic}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey='topic' tickLine={false} axisLine={false} />
                  <YAxis domain={[0, 10]} tickLine={false} axisLine={false} width={32} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey='avgTechnical'
                    fill='var(--color-avgTechnical)'
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top 5 Recurring Mistakes */}
      <Card>
        <CardHeader>
          <CardTitle className='text-base'>Top 5 Recurring Mistakes</CardTitle>
          <CardDescription>
            Aggregated across Chill Room summaries and IELTS Speaking transcript corrections.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {data.topMistakes.length === 0 ? (
            <p className='text-muted-foreground text-sm'>
              No recurring mistakes logged yet. Finish a Chill or IELTS session to populate
              insights.
            </p>
          ) : (
            <div className='space-y-3'>
              {data.topMistakes.map((m, idx) => (
                <div key={idx} className='bg-muted/30 space-y-1 rounded-lg border p-3 text-sm'>
                  <div className='flex flex-wrap items-center justify-between gap-2'>
                    <Badge variant='outline' className='capitalize'>
                      {m.type}
                    </Badge>
                    <span className='text-muted-foreground text-xs'>Seen {m.count}x</span>
                  </div>
                  <p className='text-muted-foreground text-xs line-through'>{m.example}</p>
                  <p className='font-medium'>→ {m.better}</p>
                  <p className='text-muted-foreground text-xs'>{m.why}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
