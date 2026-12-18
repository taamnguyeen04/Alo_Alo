'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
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
import { settingsMutations, settingsQueries } from '../api/queries';
import type { AppSettings } from '../api/types';
import { SettingsSection } from './settings-section';

export function GeneralSettingsPanel() {
  const queryClient = useQueryClient();
  const { data: settings } = useQuery(settingsQueries.detail());
  const [draft, setDraft] = useState<Partial<AppSettings>>({});
  const [confirmDeleteText, setConfirmDeleteText] = useState('');
  const [wiping, setWiping] = useState(false);

  const merged = { ...settings, ...draft };

  const saveMutation = useMutation({
    ...settingsMutations.update(),
    onSuccess: (updated) => {
      setDraft({});
      queryClient.setQueryData(settingsQueries.detail().queryKey, updated);
      toast.success('Đã lưu cài đặt chung.');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể lưu cài đặt.'),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: settingsQueries.all() })
  });

  const handleResetAllData = async () => {
    if (confirmDeleteText !== 'DELETE') return;
    setWiping(true);
    try {
      const res = await fetch('/api/data/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: 'DELETE' })
      });
      if (!res.ok) throw new Error('Failed to wipe data');
      setConfirmDeleteText('');
      toast.success('Đã xóa toàn bộ lịch sử, từ vựng và file ghi âm cục bộ.');
      void queryClient.invalidateQueries();
    } catch {
      toast.error('Không thể xóa dữ liệu.');
    } finally {
      setWiping(false);
    }
  };

  if (!settings) return null;

  return (
    <SettingsSection
      title='General & Data'
      description='Feedback language, daily speaking limit, recording storage, backup export and local reset.'
    >
      <div className='space-y-4'>
        <Card>
          <CardHeader>
            <CardTitle className='text-sm'>Coaching Preferences</CardTitle>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label>Feedback / Explanation Language</Label>
                <Select
                  value={merged['feedback.language'] ?? settings['feedback.language']}
                  onValueChange={(v) => {
                    if (v === 'vi' || v === 'en') {
                      setDraft((d) => ({ ...d, 'feedback.language': v }));
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='vi'>Tiếng Việt (English examples)</SelectItem>
                    <SelectItem value='en'>English</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='daily-limit'>Daily Speaking Limit (minutes)</Label>
                <Input
                  id='daily-limit'
                  type='number'
                  min={5}
                  max={480}
                  value={merged['limits.dailyMinutes'] ?? settings['limits.dailyMinutes']}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, 'limits.dailyMinutes': Number(e.target.value) }))
                  }
                />
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='proactive-mins'>Chill Proactive Check-in (minutes, 0 = off)</Label>
                <Input
                  id='proactive-mins'
                  type='number'
                  min={0}
                  max={60}
                  value={merged['chill.proactiveMinutes'] ?? settings['chill.proactiveMinutes']}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, 'chill.proactiveMinutes': Number(e.target.value) }))
                  }
                />
              </div>
            </div>

            <div className='flex items-center justify-between gap-4 pt-2'>
              <div>
                <Label htmlFor='keep-recordings'>Save WAV Audio Recordings Locally</Label>
                <p className='text-muted-foreground text-xs'>
                  Store turns under data/recordings/ (gitignored) so you can replay them in History.
                </p>
              </div>
              <Switch
                id='keep-recordings'
                checked={merged['recordings.keep'] ?? settings['recordings.keep']}
                onCheckedChange={(checked) =>
                  setDraft((d) => ({ ...d, 'recordings.keep': checked }))
                }
              />
            </div>

            <div className='flex justify-end'>
              <Button
                type='button'
                onClick={() => saveMutation.mutate(draft)}
                disabled={Object.keys(draft).length === 0 || saveMutation.isPending}
              >
                <Icons.check className='mr-1.5 size-4' />
                Save General Settings
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className='text-sm'>Backup &amp; Local Data</CardTitle>
            <CardDescription>
              Export all sessions, transcripts, reports and vocabulary to a single JSON file.
            </CardDescription>
          </CardHeader>
          <CardContent className='space-y-5'>
            <div>
              <Button
                type='button'
                variant='outline'
                size='sm'
                onClick={() => {
                  window.location.href = '/api/data/export';
                }}
              >
                <Icons.download className='mr-1.5 size-4' />
                Export JSON Backup
              </Button>
            </div>

            <div className='border-destructive/40 bg-destructive/5 space-y-3 rounded-lg border p-4'>
              <div>
                <p className='text-destructive text-sm font-semibold'>
                  Danger Zone: Delete All Data
                </p>
                <p className='text-muted-foreground text-xs'>
                  Permanently wipes all sessions, evaluations, vocabulary, presets, recordings and
                  TTS cache. Type <code>DELETE</code> to enable.
                </p>
              </div>
              <div className='flex flex-wrap items-center gap-2'>
                <Input
                  value={confirmDeleteText}
                  onChange={(e) => setConfirmDeleteText(e.target.value)}
                  placeholder='Type DELETE'
                  className='w-44 font-mono text-xs'
                />
                <Button
                  type='button'
                  variant='destructive'
                  size='sm'
                  disabled={confirmDeleteText !== 'DELETE' || wiping}
                  onClick={() => void handleResetAllData()}
                >
                  <Icons.trash className='mr-1.5 size-3.5' />
                  Delete All Data
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </SettingsSection>
  );
}
