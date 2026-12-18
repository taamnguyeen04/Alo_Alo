'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { settingsQueries } from '@/features/settings/api/queries';
import { isTauriRuntime } from '@/features/voice/hooks/use-tauri-bridge';
import { shouldTriggerAnkiSprint } from '@/lib/anki/scheduler';
import { ANKI_LAST_DONE_KEY, ANKI_SNOOZE_UNTIL_KEY } from './anki-sprint-runner';

function playSoftReminderChime(): void {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
    setTimeout(() => void ctx.close(), 500);
  } catch {
    // Ignore autoplay restrictions silently.
  }
}

/**
 * Browser-side Anki auto-sprint prompt (when running in normal browser instead of Tauri Desktop).
 * Respects active hours, snooze, and automatically defers while in an IELTS/Interview session.
 */
export function AnkiWebScheduler() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: settings } = useQuery(settingsQueries.detail());
  const [promptDue, setPromptDue] = useState(false);

  useEffect(() => {
    if (!settings || !settings['anki.enabled']) return;
    if (isTauriRuntime()) return;

    // Initialize baseline timestamp once so enabling doesn't immediately ambush the user mid-setup
    if (!localStorage.getItem(ANKI_LAST_DONE_KEY)) {
      localStorage.setItem(ANKI_LAST_DONE_KEY, String(Date.now()));
    }

    const check = async () => {
      const busyRoute =
        pathname.includes('/session/') ||
        pathname === '/dashboard/anki' ||
        pathname === '/anki-sprint';

      const lastDone = Number(localStorage.getItem(ANKI_LAST_DONE_KEY) ?? Date.now());
      const snoozedUntil = Number(localStorage.getItem(ANKI_SNOOZE_UNTIL_KEY) ?? 0);
      const now = Date.now();

      const due = shouldTriggerAnkiSprint({
        enabled: settings['anki.enabled'],
        intervalMinutes: settings['anki.intervalMinutes'],
        lastCompletedAtMs: lastDone,
        snoozedUntilMs: snoozedUntil,
        nowMs: now,
        activeHoursStart: settings['anki.activeHoursStart'],
        activeHoursEnd: settings['anki.activeHoursEnd'],
        currentHour: new Date(now).getHours(),
        isBusyOrInSession: busyRoute
      });

      if (!due) return;

      // Verify AnkiConnect actually has cards before popping up
      try {
        const res = await fetch('/api/anki/status');
        const status = (await res.json()) as {
          connected?: boolean;
          counts?: { newCount: number; dueCount: number; leechCount: number };
        };
        const available =
          (status.counts?.newCount ?? 0) +
          (status.counts?.dueCount ?? 0) +
          (status.counts?.leechCount ?? 0);
        if (status.connected && available > 0) {
          playSoftReminderChime();
          setPromptDue(true);
        }
      } catch {
        // Ignore if Anki Desktop is closed.
      }
    };

    const id = setInterval(() => void check(), 30_000);
    return () => clearInterval(id);
  }, [pathname, settings]);

  if (!promptDue || !settings) return null;

  return (
    <div className='fixed right-4 bottom-4 z-50 w-80 max-w-[calc(100vw-2rem)]'>
      <Card className='border-primary/40 shadow-lg'>
        <CardContent className='space-y-3 p-4'>
          <div className='flex items-start gap-2.5'>
            <Icons.cards className='text-primary mt-0.5 size-5 shrink-0' />
            <div className='space-y-0.5'>
              <p className='text-sm font-semibold'>Time for your Anki Sprint!</p>
              <p className='text-muted-foreground text-xs'>
                {settings['anki.cardsPerSprint']} cards ready ({settings['anki.intervalMinutes']}m
                schedule).
              </p>
            </div>
          </div>
          <div className='flex items-center gap-2'>
            <Button
              type='button'
              size='sm'
              className='flex-1'
              onClick={() => {
                setPromptDue(false);
                router.push('/dashboard/anki');
              }}
            >
              Start Now
            </Button>
            {!settings['anki.strictMode'] && (
              <Button
                type='button'
                size='sm'
                variant='outline'
                onClick={() => {
                  localStorage.setItem(ANKI_SNOOZE_UNTIL_KEY, String(Date.now() + 5 * 60_000));
                  setPromptDue(false);
                }}
              >
                Snooze 5m
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
