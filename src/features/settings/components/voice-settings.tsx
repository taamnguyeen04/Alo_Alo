'use client';

import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { useMicLevel } from '@/features/voice/hooks/use-mic-level';
import { settingsMutations, settingsQueries } from '../api/queries';
import type { AppSettings } from '../api/types';
import { SettingsSection } from './settings-section';

interface AudioDeviceItem {
  deviceId: string;
  label: string;
}

export function VoiceSettingsPanel() {
  const queryClient = useQueryClient();
  const { data: settings } = useQuery(settingsQueries.detail());
  const [draft, setDraft] = useState<Partial<AppSettings>>({});
  const [devices, setDevices] = useState<AudioDeviceItem[]>([]);
  const [testingMic, setTestingMic] = useState(false);
  const [calibrating, setCalibrating] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);
  const micMeter = useMicLevel();

  const merged = { ...settings, ...draft };

  const loadDevices = async () => {
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const inputs = list
        .filter((d) => d.kind === 'audioinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Microphone ${idx + 1}`
        }));
      setDevices(inputs);
    } catch {
      // Ignore if mediaDevices unavailable.
    }
  };

  useEffect(() => {
    let active = true;
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices
        .enumerateDevices()
        .then((list) => {
          if (!active) return;
          setDevices(
            list
              .filter((d) => d.kind === 'audioinput')
              .map((d, idx) => ({
                deviceId: d.deviceId,
                label: d.label || `Microphone ${idx + 1}`
              }))
          );
        })
        .catch(() => undefined);
    }
    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const stopMicTest = () => {
    micMeter.detach();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setTestingMic(false);
  };

  const startMicTest = async () => {
    try {
      const deviceId = merged['voice.deviceId'];
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          ...(deviceId ? { deviceId: { exact: deviceId } } : {})
        }
      });
      streamRef.current = stream;
      micMeter.attach(stream);
      setTestingMic(true);
      await loadDevices();
    } catch {
      toast.error('Không mở được micro. Kiểm tra quyền micro trên Chrome/Edge.');
    }
  };

  const handleCalibrate = async () => {
    setCalibrating(true);
    toast.info('Đang đo tiếng ồn phòng trong 5 giây — hãy giữ im lặng...');
    try {
      const deviceId = merged['voice.deviceId'];
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          ...(deviceId ? { deviceId: { exact: deviceId } } : {})
        }
      });
      const ctx = new AudioContext();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const samples: number[] = [];

      const interval = setInterval(() => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = ((data[i] ?? 128) - 128) / 128;
          sum += v * v;
        }
        samples.push(Math.sqrt(sum / data.length));
      }, 100);

      await new Promise((r) => setTimeout(r, 5000));
      clearInterval(interval);
      stream.getTracks().forEach((t) => t.stop());
      await ctx.close();

      const avgNoise = samples.reduce((a, b) => a + b, 0) / Math.max(1, samples.length);
      // Higher room noise -> raise positiveSpeechThreshold (0.45 .. 0.80)
      const suggested = Number(Math.min(0.8, Math.max(0.45, 0.45 + avgNoise * 3.0)).toFixed(2));
      setDraft((d) => ({ ...d, 'vad.positiveSpeechThreshold': suggested }));
      toast.success(`Đã đo xong! Gợi ý ngưỡng VAD: ${suggested} (nhấn Save để lưu).`);
    } catch {
      toast.error('Không thể đo tiếng ồn micro.');
    } finally {
      setCalibrating(false);
    }
  };

  const saveMutation = useMutation({
    ...settingsMutations.update(),
    onSuccess: (updated) => {
      setDraft({});
      queryClient.setQueryData(settingsQueries.detail().queryKey, updated);
      toast.success('Đã lưu cài đặt Mic & VAD.');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể lưu cài đặt.'),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: settingsQueries.all() })
  });

  if (!settings) return null;

  const threshold =
    merged['vad.positiveSpeechThreshold'] ?? settings['vad.positiveSpeechThreshold'];

  return (
    <SettingsSection
      title='Mic & VAD'
      description='Select microphone, calibrate room noise, toggle headphones barge-in and tune silence timeouts.'
    >
      <div className='space-y-4'>
        <Card>
          <CardHeader>
            <CardTitle className='text-sm'>Microphone &amp; Calibration</CardTitle>
            <CardDescription>
              Test input level or run a 5-second room noise check to recommend VAD threshold.
            </CardDescription>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='flex flex-wrap items-center gap-2'>
              <Select
                value={merged['voice.deviceId'] || '__default__'}
                onValueChange={(v) =>
                  setDraft((d) => ({ ...d, 'voice.deviceId': v === '__default__' || !v ? '' : v }))
                }
              >
                <SelectTrigger className='w-72'>
                  <SelectValue placeholder='System default microphone' />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='__default__'>System default microphone</SelectItem>
                  {devices
                    .filter((d) => d.deviceId)
                    .map((d) => (
                      <SelectItem key={d.deviceId} value={d.deviceId}>
                        {d.label}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>

              {!testingMic ? (
                <Button
                  type='button'
                  size='sm'
                  variant='outline'
                  onClick={() => void startMicTest()}
                >
                  <Icons.mic className='mr-1.5 size-3.5' /> Test Mic
                </Button>
              ) : (
                <Button type='button' size='sm' variant='destructive' onClick={stopMicTest}>
                  <Icons.stop className='mr-1.5 size-3.5' /> Stop Test
                </Button>
              )}

              <Button
                type='button'
                size='sm'
                variant='secondary'
                disabled={calibrating}
                onClick={() => void handleCalibrate()}
              >
                {calibrating ? (
                  <Icons.spinner className='mr-1.5 size-3.5 animate-spin' />
                ) : (
                  <Icons.adjustments className='mr-1.5 size-3.5' />
                )}
                Calibrate (5s)
              </Button>
            </div>

            <div className='space-y-1'>
              <div className='flex justify-between text-xs'>
                <span className='text-muted-foreground'>Live Input Level</span>
                <span className='font-mono tabular-nums'>{Math.round(micMeter.level * 100)}%</span>
              </div>
              <Progress value={Math.round(micMeter.level * 100)} className='h-2' />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className='text-sm'>Barge-in &amp; VAD Sensitivity</CardTitle>
          </CardHeader>
          <CardContent className='space-y-5'>
            <div className='flex items-center justify-between gap-4'>
              <div>
                <Label htmlFor='headphones-mode'>Headphones Mode (Barge-in)</Label>
                <p className='text-muted-foreground text-xs'>
                  Keep ON only when wearing headphones so interrupting stops AI playback without
                  echo loops.
                </p>
              </div>
              <Switch
                id='headphones-mode'
                checked={merged['voice.headphones'] ?? settings['voice.headphones']}
                onCheckedChange={(checked) =>
                  setDraft((d) => ({ ...d, 'voice.headphones': checked }))
                }
              />
            </div>

            <div className='space-y-2'>
              <div className='flex justify-between text-xs'>
                <Label>Positive Speech Threshold</Label>
                <span className='font-mono tabular-nums'>{threshold.toFixed(2)}</span>
              </div>
              <Slider
                min={0.2}
                max={0.9}
                step={0.05}
                value={[threshold]}
                onValueChange={(vals) => {
                  const v = Array.isArray(vals) ? vals[0] : vals;
                  if (typeof v === 'number') {
                    setDraft((d) => ({
                      ...d,
                      'vad.positiveSpeechThreshold': Number(v.toFixed(2))
                    }));
                  }
                }}
              />
            </div>

            <div className='grid gap-3 sm:grid-cols-3'>
              <div className='space-y-1.5'>
                <Label htmlFor='red-chill' className='text-xs'>
                  Chill Silence (ms)
                </Label>
                <Input
                  id='red-chill'
                  type='number'
                  min={300}
                  max={5000}
                  step={100}
                  value={merged['vad.redemptionMs.chill'] ?? settings['vad.redemptionMs.chill']}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, 'vad.redemptionMs.chill': Number(e.target.value) }))
                  }
                />
              </div>
              <div className='space-y-1.5'>
                <Label htmlFor='red-interview' className='text-xs'>
                  Interview Silence (ms)
                </Label>
                <Input
                  id='red-interview'
                  type='number'
                  min={300}
                  max={5000}
                  step={100}
                  value={
                    merged['vad.redemptionMs.interview'] ?? settings['vad.redemptionMs.interview']
                  }
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      'vad.redemptionMs.interview': Number(e.target.value)
                    }))
                  }
                />
              </div>
              <div className='space-y-1.5'>
                <Label htmlFor='red-ielts' className='text-xs'>
                  IELTS Silence (ms)
                </Label>
                <Input
                  id='red-ielts'
                  type='number'
                  min={300}
                  max={5000}
                  step={100}
                  value={merged['vad.redemptionMs.ielts'] ?? settings['vad.redemptionMs.ielts']}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, 'vad.redemptionMs.ielts': Number(e.target.value) }))
                  }
                />
              </div>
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
            Save Voice Settings
          </Button>
        </div>
      </div>
    </SettingsSection>
  );
}
