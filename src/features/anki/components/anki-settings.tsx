'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Icons } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { settingsMutations, settingsQueries } from '@/features/settings/api/queries';
import type { AppSettings } from '@/features/settings/api/types';
import { SettingsSection } from '@/features/settings/components/settings-section';
import { cn } from '@/lib/utils';

interface AnkiStatusPayload {
  connected: boolean;
  version: number | null;
  url: string;
  decks: string[];
  models: string[];
  modelFields: string[];
  selectedDeck: string;
  counts: {
    newCount: number;
    dueCount: number;
    leechCount: number;
  };
  error?: string;
}

const INTERVAL_PRESETS = [10, 15, 20, 30, 45, 60] as const;
const CARD_COUNT_PRESETS = [10, 20, 30, 40, 50] as const;

export function AnkiSettingsPanel() {
  const queryClient = useQueryClient();
  const { data: settings } = useQuery(settingsQueries.detail());
  const [draft, setDraft] = useState<Partial<AppSettings>>({});

  const merged = settings ? { ...settings, ...draft } : null;
  const activeUrl = merged?.['anki.url'] ?? 'http://127.0.0.1:8765';
  const activeDeck = merged?.['anki.deck'] ?? '';
  const activeModel = merged?.['anki.pushModel'] ?? 'Basic';

  const statusQuery = useQuery({
    queryKey: ['anki-status', activeUrl, activeDeck, activeModel],
    queryFn: () => {
      const qs = new URLSearchParams({
        url: activeUrl,
        deck: activeDeck,
        model: activeModel
      });
      return fetch(`/api/anki/status?${qs.toString()}`).then(
        (r) => r.json() as Promise<AnkiStatusPayload>
      );
    },
    enabled: Boolean(settings),
    retry: false
  });

  const saveMutation = useMutation({
    ...settingsMutations.update(),
    onSuccess: (updated) => {
      setDraft({});
      queryClient.setQueryData(settingsQueries.detail().queryKey, updated);
      toast.success('Đã lưu cài đặt Anki & Auto Study Sprint.');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể lưu cài đặt.'),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: settingsQueries.all() })
  });

  if (!settings || !merged) return null;

  const status = statusQuery.data;

  return (
    <SettingsSection
      title='Anki & Auto Study Sprint'
      description='Connect to local Anki Desktop (AnkiConnect) to auto-launch periodic flashcard sprints and push new vocabulary with TTS audio.'
    >
      <div className='space-y-4'>
        {/* Connection Status Card */}
        <Card>
          <CardHeader className='flex flex-row flex-wrap items-start justify-between gap-3'>
            <div className='space-y-1'>
              <div className='flex flex-wrap items-center gap-2'>
                <CardTitle className='text-sm'>AnkiConnect Connection</CardTitle>
                {statusQuery.isFetching ? (
                  <Badge variant='outline'>Checking...</Badge>
                ) : status?.connected ? (
                  <Badge variant='default'>Connected · v{status.version}</Badge>
                ) : (
                  <Badge variant='destructive'>Not Connected</Badge>
                )}
              </div>
              <CardDescription>
                Runs 100% locally via AnkiConnect add-on (code{' '}
                <code className='font-mono'>2055492159</code>).
              </CardDescription>
            </div>
            <Button
              type='button'
              size='sm'
              variant='outline'
              onClick={() => void statusQuery.refetch()}
              disabled={statusQuery.isFetching}
            >
              <Icons.refresh
                className={cn('mr-1.5 size-3.5', statusQuery.isFetching && 'animate-spin')}
              />
              Test Connection
            </Button>
          </CardHeader>
          <CardContent className='space-y-3'>
            <div className='space-y-1.5'>
              <Label className='text-xs'>AnkiConnect URL</Label>
              <Input
                value={merged['anki.url']}
                onChange={(e) => setDraft((d) => ({ ...d, 'anki.url': e.target.value }))}
                placeholder='http://127.0.0.1:8765'
                className='font-mono text-xs'
              />
            </div>

            {status?.connected ? (
              <div className='bg-muted/40 grid gap-2 rounded-lg border p-3 text-xs sm:grid-cols-3'>
                <div>
                  <span className='text-muted-foreground'>New cards</span>
                  <p className='text-sm font-semibold tabular-nums'>{status.counts.newCount}</p>
                </div>
                <div>
                  <span className='text-muted-foreground'>Due today</span>
                  <p className='text-sm font-semibold tabular-nums'>{status.counts.dueCount}</p>
                </div>
                <div>
                  <span className='text-muted-foreground'>Leeches (lapses &ge; 3)</span>
                  <p className='text-sm font-semibold tabular-nums'>{status.counts.leechCount}</p>
                </div>
              </div>
            ) : (
              <div className='bg-muted/30 space-y-1.5 rounded-lg border p-3 text-xs'>
                <p className='font-medium'>3-step setup on Windows Anki Desktop:</p>
                <ol className='text-muted-foreground list-decimal space-y-1 pl-4'>
                  <li>
                    Open Anki Desktop → <strong>Tools → Add-ons → Get Add-ons...</strong>
                  </li>
                  <li>
                    Paste code <code className='text-foreground font-mono'>2055492159</code>{' '}
                    (AnkiConnect) and click OK.
                  </li>
                  <li>
                    Restart Anki Desktop (keep it open in background) and click{' '}
                    <strong>Test Connection</strong>.
                  </li>
                </ol>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Auto Study Sprint Schedule Card */}
        <Card>
          <CardHeader>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <div>
                <CardTitle className='text-sm'>Auto Study Sprint Schedule</CardTitle>
                <CardDescription>
                  Automatically pops up on Tauri Desktop (and alerts on Web) every N minutes to
                  complete a card sprint.
                </CardDescription>
              </div>
              <Switch
                checked={merged['anki.enabled']}
                onCheckedChange={(checked) => setDraft((d) => ({ ...d, 'anki.enabled': checked }))}
                aria-label='Enable Auto Anki Study Sprint'
              />
            </div>
          </CardHeader>
          <CardContent className='space-y-5'>
            {/* Deck + Filter */}
            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label className='text-xs'>Target Anki Deck</Label>
                {status?.decks && status.decks.length > 0 ? (
                  <Select
                    value={merged['anki.deck'] || status.selectedDeck}
                    onValueChange={(val) => val && setDraft((d) => ({ ...d, 'anki.deck': val }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder='Select a deck' />
                    </SelectTrigger>
                    <SelectContent>
                      {status.decks.map((deck) => (
                        <SelectItem key={deck} value={deck}>
                          {deck}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    value={merged['anki.deck']}
                    onChange={(e) => setDraft((d) => ({ ...d, 'anki.deck': e.target.value }))}
                    placeholder='Leave blank for first Anki deck, or type deck name'
                  />
                )}
              </div>

              <div className='space-y-1.5'>
                <Label className='text-xs'>Cards to Pull</Label>
                <Select
                  value={merged['anki.filter']}
                  onValueChange={(val) =>
                    val &&
                    setDraft((d) => ({
                      ...d,
                      'anki.filter': val as AppSettings['anki.filter']
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='new_and_due'>New + Due (Recommended)</SelectItem>
                    <SelectItem value='new'>Only New Cards</SelectItem>
                    <SelectItem value='due'>Only Due Reviews</SelectItem>
                    <SelectItem value='leech'>Hard / Leeches (Lapses &ge; 3)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Interval Minutes */}
            <div className='space-y-2'>
              <div className='flex items-center justify-between text-xs'>
                <Label>Sprint Interval (minutes)</Label>
                <span className='font-mono font-semibold tabular-nums'>
                  Every {merged['anki.intervalMinutes']} min
                </span>
              </div>
              <div className='flex flex-wrap items-center gap-1.5'>
                {INTERVAL_PRESETS.map((m) => (
                  <Button
                    key={m}
                    type='button'
                    size='sm'
                    variant={merged['anki.intervalMinutes'] === m ? 'default' : 'outline'}
                    className='h-7 px-2.5 text-xs'
                    onClick={() => setDraft((d) => ({ ...d, 'anki.intervalMinutes': m }))}
                  >
                    {m}m
                  </Button>
                ))}
                <Input
                  type='number'
                  min={5}
                  max={180}
                  value={merged['anki.intervalMinutes']}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isFinite(n)) {
                      setDraft((d) => ({ ...d, 'anki.intervalMinutes': Math.round(n) }));
                    }
                  }}
                  className='h-7 w-20 text-xs tabular-nums'
                />
              </div>
            </div>

            {/* Cards Per Sprint */}
            <div className='space-y-2'>
              <div className='flex items-center justify-between text-xs'>
                <Label>Cards per Sprint</Label>
                <span className='font-mono font-semibold tabular-nums'>
                  {merged['anki.cardsPerSprint']} cards
                </span>
              </div>
              <div className='flex flex-wrap items-center gap-1.5'>
                {CARD_COUNT_PRESETS.map((c) => (
                  <Button
                    key={c}
                    type='button'
                    size='sm'
                    variant={merged['anki.cardsPerSprint'] === c ? 'default' : 'outline'}
                    className='h-7 px-2.5 text-xs'
                    onClick={() => setDraft((d) => ({ ...d, 'anki.cardsPerSprint': c }))}
                  >
                    {c}
                  </Button>
                ))}
                <Input
                  type='number'
                  min={5}
                  max={100}
                  value={merged['anki.cardsPerSprint']}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isFinite(n)) {
                      setDraft((d) => ({ ...d, 'anki.cardsPerSprint': Math.round(n) }));
                    }
                  }}
                  className='h-7 w-20 text-xs tabular-nums'
                />
              </div>
            </div>

            {/* Active Hours */}
            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label className='text-xs'>Active Hours Start (0–23)</Label>
                <Input
                  type='number'
                  min={0}
                  max={23}
                  value={merged['anki.activeHoursStart']}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      'anki.activeHoursStart': Math.max(0, Math.min(23, Number(e.target.value)))
                    }))
                  }
                  className='tabular-nums'
                />
              </div>
              <div className='space-y-1.5'>
                <Label className='text-xs'>Active Hours End (0–23)</Label>
                <Input
                  type='number'
                  min={0}
                  max={23}
                  value={merged['anki.activeHoursEnd']}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      'anki.activeHoursEnd': Math.max(0, Math.min(23, Number(e.target.value)))
                    }))
                  }
                  className='tabular-nums'
                />
              </div>
            </div>

            {/* Behavior toggles */}
            <div className='space-y-3 border-t pt-3'>
              <div className='flex items-center justify-between gap-4'>
                <div>
                  <p className='text-sm font-medium'>Strict Focus Mode</p>
                  <p className='text-muted-foreground text-xs'>
                    Hides the Snooze button and keeps the Tauri sprint window on top until all cards
                    are done.
                  </p>
                </div>
                <Switch
                  checked={merged['anki.strictMode']}
                  onCheckedChange={(checked) =>
                    setDraft((d) => ({ ...d, 'anki.strictMode': checked }))
                  }
                />
              </div>
              <div className='flex items-center justify-between gap-4'>
                <div>
                  <p className='text-sm font-medium'>Auto-Play Pronunciation Audio</p>
                  <p className='text-muted-foreground text-xs'>
                    Plays embedded Anki audio (or cached TTS) automatically on each card.
                  </p>
                </div>
                <Switch
                  checked={merged['anki.autoPlayAudio']}
                  onCheckedChange={(checked) =>
                    setDraft((d) => ({ ...d, 'anki.autoPlayAudio': checked }))
                  }
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Push-to-Anki Note Type Mapping */}
        <Card>
          <CardHeader>
            <CardTitle className='text-sm'>Push Vocabulary to Anki (Field Mapping)</CardTitle>
            <CardDescription>
              Used when pushing new words or mispronounced IELTS words from Alo Alo into Anki with
              TTS MP3 audio.
            </CardDescription>
          </CardHeader>
          <CardContent className='grid gap-3 sm:grid-cols-3'>
            <div className='space-y-1.5'>
              <Label className='text-xs'>Note Type</Label>
              {status?.models && status.models.length > 0 ? (
                <Select
                  value={merged['anki.pushModel']}
                  onValueChange={(val) => val && setDraft((d) => ({ ...d, 'anki.pushModel': val }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {status.models.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  value={merged['anki.pushModel']}
                  onChange={(e) => setDraft((d) => ({ ...d, 'anki.pushModel': e.target.value }))}
                  placeholder='Basic'
                />
              )}
            </div>
            <div className='space-y-1.5'>
              <Label className='text-xs'>Front Field (Word + Audio)</Label>
              <Input
                value={merged['anki.pushFrontField']}
                onChange={(e) => setDraft((d) => ({ ...d, 'anki.pushFrontField': e.target.value }))}
                placeholder={status?.modelFields?.[0] ?? 'Front'}
              />
            </div>
            <div className='space-y-1.5'>
              <Label className='text-xs'>Back Field (Meaning + Example)</Label>
              <Input
                value={merged['anki.pushBackField']}
                onChange={(e) => setDraft((d) => ({ ...d, 'anki.pushBackField': e.target.value }))}
                placeholder={status?.modelFields?.[1] ?? 'Back'}
              />
            </div>
          </CardContent>
        </Card>

        <div className='flex flex-wrap items-center justify-between gap-3'>
          <Link
            href='/dashboard/anki'
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            <Icons.cards className='mr-1.5 size-4' />
            Open Anki Sprint Room
          </Link>
          <Button
            type='button'
            onClick={() => saveMutation.mutate(draft)}
            disabled={Object.keys(draft).length === 0 || saveMutation.isPending}
          >
            {saveMutation.isPending ? (
              <Icons.spinner className='mr-1.5 size-4 animate-spin' />
            ) : (
              <Icons.check className='mr-1.5 size-4' />
            )}
            Save Anki Settings
          </Button>
        </div>
      </div>
    </SettingsSection>
  );
}
