'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Icons } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { settingsMutations, settingsQueries } from '../api/queries';
import type { AppSettings } from '../api/types';
import { SettingsSection } from './settings-section';

interface CatalogModel {
  id: string;
  name: string;
  pricing: { prompt: number; completion: number };
  contextLength?: number;
  voices?: string[];
  isFree: boolean;
}

function formatPrice(m: CatalogModel): string {
  if (m.isFree) return 'FREE ($0)';
  const p = (m.pricing.prompt * 1e6).toFixed(3);
  const c = (m.pricing.completion * 1e6).toFixed(3);
  return `$${p} / $${c} per 1M`;
}

function ModelPickerField({
  label,
  value,
  models,
  onChange
}: {
  label: string;
  value: string;
  models: CatalogModel[];
  onChange: (modelId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? models.filter((m) => m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q))
      : models;
    return list.slice(0, 12);
  }, [models, query]);

  return (
    <div className='space-y-2 rounded-lg border p-3'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <Label className='text-sm font-semibold'>{label}</Label>
        <Badge variant='secondary' className='font-mono text-[11px]'>
          {value}
        </Badge>
      </div>
      <div className='flex gap-2'>
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder='Model slug (e.g. nvidia/nemotron-3.5-super-vl:free)'
          className='font-mono text-xs'
        />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder='Filter catalog...'
          className='w-44 text-xs'
        />
      </div>
      {filtered.length > 0 && (
        <div className='max-h-36 space-y-1 overflow-y-auto pt-1'>
          {filtered.map((m) => (
            <button
              key={m.id}
              type='button'
              onClick={() => onChange(m.id)}
              className={`hover:bg-muted flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-xs ${
                m.id === value ? 'bg-muted font-medium' : ''
              }`}
            >
              <span className='truncate font-mono'>{m.id}</span>
              <span className='text-muted-foreground shrink-0'>{formatPrice(m)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function AiSettingsPanel() {
  const queryClient = useQueryClient();
  const { data: settings } = useQuery(settingsQueries.detail());
  const chatCatalog = useQuery({
    queryKey: ['ai-models', 'chat'],
    queryFn: () =>
      fetch('/api/ai/models?kind=chat').then((r) => r.json() as Promise<{ models: CatalogModel[] }>)
  });
  const sttCatalog = useQuery({
    queryKey: ['ai-models', 'stt'],
    queryFn: () =>
      fetch('/api/ai/models?kind=stt').then((r) => r.json() as Promise<{ models: CatalogModel[] }>)
  });
  const ttsCatalog = useQuery({
    queryKey: ['ai-models', 'tts'],
    queryFn: () =>
      fetch('/api/ai/models?kind=tts').then((r) => r.json() as Promise<{ models: CatalogModel[] }>)
  });
  const audioCatalog = useQuery({
    queryKey: ['ai-models', 'audio'],
    queryFn: () =>
      fetch('/api/ai/models?kind=audio').then(
        (r) => r.json() as Promise<{ models: CatalogModel[] }>
      )
  });
  const healthQuery = useQuery({
    queryKey: ['ai-health-mini'],
    queryFn: () =>
      fetch('/api/ai/health').then(
        (r) => r.json() as Promise<{ ok?: boolean; azureSpeechConfigured?: boolean }>
      )
  });

  const [draft, setDraft] = useState<Partial<AppSettings>>({});
  const [testingVoice, setTestingVoice] = useState(false);

  const merged = { ...settings, ...draft };
  const currentTtsModel = (ttsCatalog.data?.models ?? []).find(
    (m) => m.id === merged['models.tts']
  );
  const voiceChoices = currentTtsModel?.voices?.slice(0, 20) ?? [
    'alloy',
    'echo',
    'fable',
    'onyx',
    'nova',
    'shimmer'
  ];

  const saveMutation = useMutation({
    ...settingsMutations.update(),
    onSuccess: (updated) => {
      setDraft({});
      queryClient.setQueryData(settingsQueries.detail().queryKey, updated);
      toast.success('Đã lưu cài đặt AI & Giọng đọc (có hiệu lực ngay).');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể lưu cài đặt.'),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: settingsQueries.all() })
  });

  const handleTestVoice = async () => {
    setTestingVoice(true);
    try {
      const res = await fetch('/api/voice/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: 'Hi! This is your Alo Alo English speaking coach. How does this voice sound?',
          model: merged['models.tts'],
          voice: merged['tts.voice'],
          speed: merged['tts.speed']
        })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error?.message || `TTS test failed (${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.addEventListener('ended', () => URL.revokeObjectURL(url), { once: true });
      await audio.play();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Lỗi phát thử giọng đọc.');
    } finally {
      setTestingVoice(false);
    }
  };

  if (!settings) return null;

  return (
    <SettingsSection
      title='Models & Voice'
      description='Override .env.local defaults with any OpenRouter chat, evaluation, STT or TTS model.'
    >
      <div className='space-y-4'>
        <ModelPickerField
          label='Chat Model (Chill, Interview Turns, IELTS Part 3)'
          value={merged['models.chat'] ?? settings['models.chat']}
          models={chatCatalog.data?.models ?? []}
          onChange={(v) => setDraft((d) => ({ ...d, 'models.chat': v }))}
        />

        <ModelPickerField
          label='Evaluation Model (Scoring & Detailed Reports)'
          value={merged['models.eval'] ?? settings['models.eval']}
          models={chatCatalog.data?.models ?? []}
          onChange={(v) => setDraft((d) => ({ ...d, 'models.eval': v }))}
        />

        <ModelPickerField
          label='Speech-to-Text (STT) Model'
          value={merged['models.stt'] ?? settings['models.stt']}
          models={sttCatalog.data?.models ?? []}
          onChange={(v) => setDraft((d) => ({ ...d, 'models.stt': v }))}
        />

        <ModelPickerField
          label='Text-to-Speech (TTS) Model'
          value={merged['models.tts'] ?? settings['models.tts']}
          models={ttsCatalog.data?.models ?? []}
          onChange={(v) => setDraft((d) => ({ ...d, 'models.tts': v }))}
        />

        <Card>
          <CardHeader>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <CardTitle className='text-sm'>Pronunciation Assessment (IELTS Audio)</CardTitle>
              <Badge
                variant={healthQuery.data?.azureSpeechConfigured ? 'default' : 'outline'}
                className='text-[11px]'
              >
                {healthQuery.data?.azureSpeechConfigured
                  ? 'Azure Speech Ready'
                  : 'Azure Speech: Not Configured'}
              </Badge>
            </div>
            <CardDescription>
              Assess word accuracy, ending sounds, word stress and intonation directly from WAV
              audio. Auto uses Azure Speech when keys exist in .env.local, otherwise OpenRouter
              audio models.
            </CardDescription>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='flex flex-wrap gap-2'>
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: 'openrouter', label: 'OpenRouter Audio' },
                  { id: 'azure', label: 'Azure Speech (en-US)' },
                  { id: 'off', label: 'Off' }
                ] as const
              ).map((opt) => (
                <Button
                  key={opt.id}
                  type='button'
                  size='sm'
                  variant={
                    (merged['pronunciation.provider'] ?? settings['pronunciation.provider']) ===
                    opt.id
                      ? 'default'
                      : 'outline'
                  }
                  onClick={() => setDraft((d) => ({ ...d, 'pronunciation.provider': opt.id }))}
                >
                  {opt.label}
                </Button>
              ))}
            </div>

            <ModelPickerField
              label='OpenRouter Audio Pronunciation Model (audio-input)'
              value={merged['models.pronunciation'] ?? settings['models.pronunciation']}
              models={audioCatalog.data?.models ?? []}
              onChange={(v) => setDraft((d) => ({ ...d, 'models.pronunciation': v }))}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className='text-sm'>Voice &amp; Speed</CardTitle>
            <CardDescription>Choose voice name, speaking pace and preview audio.</CardDescription>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='flex flex-wrap items-center gap-2'>
              <Input
                value={merged['tts.voice'] ?? settings['tts.voice']}
                onChange={(e) => setDraft((d) => ({ ...d, 'tts.voice': e.target.value }))}
                placeholder='Voice name'
                className='w-48 font-mono text-xs'
              />
              <Button
                type='button'
                size='sm'
                variant='secondary'
                onClick={() => void handleTestVoice()}
                disabled={testingVoice}
              >
                {testingVoice ? (
                  <Icons.spinner className='mr-1.5 size-3.5 animate-spin' />
                ) : (
                  <Icons.volume className='mr-1.5 size-3.5' />
                )}
                Test Voice
              </Button>
            </div>
            <div className='flex flex-wrap gap-1.5'>
              {voiceChoices.map((v) => (
                <Button
                  key={v}
                  type='button'
                  size='sm'
                  variant={
                    (merged['tts.voice'] ?? settings['tts.voice']) === v ? 'default' : 'outline'
                  }
                  className='h-7 px-2.5 text-xs'
                  onClick={() => setDraft((d) => ({ ...d, 'tts.voice': v }))}
                >
                  {v}
                </Button>
              ))}
            </div>

            <div className='space-y-2'>
              <div className='flex items-center justify-between text-xs'>
                <Label>TTS Speed</Label>
                <span className='font-mono tabular-nums'>
                  {(merged['tts.speed'] ?? settings['tts.speed']).toFixed(2)}x
                </span>
              </div>
              <Slider
                min={0.7}
                max={1.5}
                step={0.05}
                value={[merged['tts.speed'] ?? settings['tts.speed']]}
                onValueChange={(vals) => {
                  const val = Array.isArray(vals) ? vals[0] : vals;
                  if (typeof val === 'number') {
                    setDraft((d) => ({ ...d, 'tts.speed': Number(val.toFixed(2)) }));
                  }
                }}
              />
            </div>
          </CardContent>
        </Card>

        <div className='flex justify-end'>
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
            Save AI Settings
          </Button>
        </div>
      </div>
    </SettingsSection>
  );
}
