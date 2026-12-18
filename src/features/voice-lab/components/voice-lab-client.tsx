'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Icons } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { PronunciationPanel } from '@/features/ielts/components/pronunciation-panel';
import { audioBlobToWav16k } from '@/features/voice/lib/wav';
import type { PronunciationResult } from '@/lib/ai/pronunciation/types';
import { EchoConversationTab } from './echo-conversation-tab';

interface HealthData {
  ok: boolean;
  ms: number;
  azureSpeechConfigured?: boolean;
  key: {
    limit: number | null;
    limitRemaining: number | null;
    usage: number;
    isFreeTier: boolean;
  };
  models: {
    chat: string;
    eval: string;
    stt: string;
    tts: string;
    ttsVoice: string;
    pronunciation?: string;
    pronunciationProvider?: string;
  };
}

interface SttResponse {
  text: string;
  durationSec?: number;
  costUsd?: number;
  model: string;
  ms: number;
  words?: Array<{ word: string; start: number; end: number }>;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const DEFAULT_VOICES = ['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer'];

export function VoiceLabClient() {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);

  // STT state
  const [recording, setRecording] = useState(false);
  const [sttLoading, setSttLoading] = useState(false);
  const [withTimestamps, setWithTimestamps] = useState(true);
  const [sttResult, setSttResult] = useState<SttResponse | null>(null);
  const [sttError, setSttError] = useState<string | null>(null);
  const [lastWav, setLastWav] = useState<Blob | null>(null);
  const [pronLoading, setPronLoading] = useState(false);
  const [pronResult, setPronResult] = useState<PronunciationResult | null>(null);
  const [pronMs, setPronMs] = useState<number | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  // TTS state
  const [ttsText, setTtsText] = useState('Hello, how are you today? Ready to practice English?');
  const [ttsVoice, setTtsVoice] = useState('alloy');
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsMeta, setTtsMeta] = useState<{ ms: number; bytes: number } | null>(null);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  // Echo chat state
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMs, setChatMs] = useState<number | null>(null);

  const checkHealth = useCallback(async () => {
    setHealthLoading(true);
    setHealthError(null);
    try {
      const res = await fetch('/api/ai/health', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        setHealth(null);
        setHealthError(data?.error?.message || `HTTP ${res.status}`);
        return;
      }
      setHealth(data as HealthData);
      if (data?.models?.ttsVoice) {
        setTtsVoice(data.models.ttsVoice);
      }
    } catch (err) {
      setHealth(null);
      setHealthError(err instanceof Error ? err.message : 'Failed to check OpenRouter health');
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/ai/health', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setHealthError(data?.error?.message || `HTTP ${res.status}`);
          return;
        }
        setHealth(data as HealthData);
        if (data?.models?.ttsVoice) {
          setTtsVoice(data.models.ttsVoice);
        }
      })
      .catch((err) => {
        if (!active) return;
        setHealthError(err instanceof Error ? err.message : 'Failed to check OpenRouter health');
      });

    return () => {
      active = false;
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, []);

  const startRecording = async () => {
    setSttError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const rawBlob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        setSttLoading(true);
        try {
          const { wav } = await audioBlobToWav16k(rawBlob);
          setLastWav(wav);
          setPronResult(null);
          const form = new FormData();
          form.append('file', new File([wav], 'recording.wav', { type: 'audio/wav' }));
          form.append('withTimestamps', withTimestamps ? '1' : '0');
          const res = await fetch('/api/voice/stt', { method: 'POST', body: form });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data?.error?.message || `STT failed (${res.status})`);
          }
          setSttResult(data as SttResponse);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'STT failed';
          setSttError(msg);
          toast.error(msg);
        } finally {
          setSttLoading(false);
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Không truy cập được micro. Hãy cấp quyền micro cho localhost.';
      setSttError(msg);
      toast.error(msg);
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    recorderRef.current = null;
    setRecording(false);
  };

  const handleAssessPronunciation = async () => {
    if (!lastWav) return;
    setPronLoading(true);
    try {
      const form = new FormData();
      form.append('file', new File([lastWav], 'pron.wav', { type: 'audio/wav' }));
      if (sttResult?.text) {
        form.append('referenceText', sttResult.text);
      }
      const res = await fetch('/api/voice/pronunciation', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || `Pronunciation check failed (${res.status})`);
      }
      setPronResult(data.result as PronunciationResult);
      setPronMs(typeof data.ms === 'number' ? data.ms : null);
      toast.success('Đã chấm phát âm xong.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Lỗi chấm phát âm.');
    } finally {
      setPronLoading(false);
    }
  };

  const handleSpeak = async () => {
    if (!ttsText.trim()) return;
    setTtsLoading(true);
    setTtsError(null);
    const t0 = performance.now();
    try {
      const res = await fetch('/api/voice/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: ttsText.trim(), voice: ttsVoice })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error?.message || `TTS failed (${res.status})`);
      }
      const blob = await res.blob();
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;
      const audio = new Audio(url);
      audioRef.current = audio;
      await audio.play();
      setTtsMeta({ ms: Math.round(performance.now() - t0), bytes: blob.size });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'TTS failed';
      setTtsError(msg);
      toast.error(msg);
    } finally {
      setTtsLoading(false);
    }
  };

  const handleEchoSend = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || chatLoading) return;
    const nextMessages: ChatMessage[] = [...messages, { role: 'user', content: text }];
    setMessages([...nextMessages, { role: 'assistant', content: '' }]);
    setChatInput('');
    setChatLoading(true);
    const t0 = performance.now();

    try {
      const res = await fetch('/api/rooms/echo/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: nextMessages })
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error?.message || `Echo reply failed (${res.status})`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setMessages([...nextMessages, { role: 'assistant', content: acc }]);
      }
      setChatMs(Math.round(performance.now() - t0));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Echo chat failed';
      toast.error(msg);
      setMessages(nextMessages);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className='flex flex-col gap-6'>
      {/* OpenRouter Health Card */}
      <Card>
        <CardHeader className='flex flex-row items-center justify-between gap-4'>
          <div>
            <CardTitle className='flex items-center gap-2 text-base'>
              <Icons.sparkles className='size-4' />
              OpenRouter Health
              {health && <Badge variant='secondary'>Connected · {health.ms} ms</Badge>}
              {healthError && <Badge variant='destructive'>Error</Badge>}
            </CardTitle>
            <CardDescription>
              Server-side key status and active models from .env.local / settings.
            </CardDescription>
          </div>
          <Button variant='outline' size='sm' onClick={checkHealth} disabled={healthLoading}>
            <Icons.refresh
              className={healthLoading ? 'mr-1.5 size-3.5 animate-spin' : 'mr-1.5 size-3.5'}
            />
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          {healthError && <p className='text-destructive text-sm'>{healthError}</p>}
          {health && (
            <div className='grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-6'>
              <div>
                <p className='text-muted-foreground text-xs'>Chat model</p>
                <p className='truncate font-mono text-xs'>{health.models.chat}</p>
              </div>
              <div>
                <p className='text-muted-foreground text-xs'>Eval model</p>
                <p className='truncate font-mono text-xs'>{health.models.eval}</p>
              </div>
              <div>
                <p className='text-muted-foreground text-xs'>STT model</p>
                <p className='truncate font-mono text-xs'>{health.models.stt}</p>
              </div>
              <div>
                <p className='text-muted-foreground text-xs'>TTS model / voice</p>
                <p className='truncate font-mono text-xs'>
                  {health.models.tts} ({health.models.ttsVoice})
                </p>
              </div>
              <div>
                <p className='text-muted-foreground text-xs'>Pronunciation</p>
                <p className='truncate font-mono text-xs'>
                  {health.azureSpeechConfigured
                    ? 'Azure Speech (en-US)'
                    : health.models.pronunciation || 'OpenRouter Audio'}
                </p>
              </div>
              <div>
                <p className='text-muted-foreground text-xs'>Usage / Remaining</p>
                <p className='font-mono text-xs'>
                  ${health.key.usage.toFixed(4)} /{' '}
                  {health.key.limitRemaining !== null
                    ? `$${health.key.limitRemaining.toFixed(4)}`
                    : 'Unlimited'}
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Tabs defaultValue='conversation' className='space-y-4'>
        <TabsList>
          <TabsTrigger value='conversation'>Conversation (VAD)</TabsTrigger>
          <TabsTrigger value='manual'>Manual STT / TTS / Stream</TabsTrigger>
        </TabsList>

        <TabsContent value='conversation'>
          <EchoConversationTab />
        </TabsContent>

        <TabsContent value='manual' className='space-y-6'>
          <div className='grid gap-6 lg:grid-cols-2'>
            {/* STT Card */}
            <Card>
              <CardHeader>
                <CardTitle className='flex items-center gap-2 text-base'>
                  <Icons.mic className='size-4' />
                  Speech-to-Text (STT)
                </CardTitle>
                <CardDescription>
                  Records mic audio, resamples to 16 kHz mono WAV and posts to /api/voice/stt.
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-4'>
                <div className='flex flex-wrap items-center justify-between gap-3'>
                  <div className='flex items-center gap-2'>
                    {!recording ? (
                      <Button onClick={startRecording} disabled={sttLoading}>
                        {sttLoading ? (
                          <Icons.spinner className='mr-1.5 size-4 animate-spin' />
                        ) : (
                          <Icons.mic className='mr-1.5 size-4' />
                        )}
                        {sttLoading ? 'Transcribing...' : 'Record'}
                      </Button>
                    ) : (
                      <Button variant='destructive' onClick={stopRecording}>
                        <Icons.stop className='mr-1.5 size-4' />
                        Stop & Transcribe
                      </Button>
                    )}
                  </div>
                  <div className='flex items-center gap-2'>
                    <Switch
                      id='stt-timestamps'
                      checked={withTimestamps}
                      onCheckedChange={setWithTimestamps}
                    />
                    <Label htmlFor='stt-timestamps' className='text-xs'>
                      Word timestamps
                    </Label>
                  </div>
                </div>

                {sttError && <p className='text-destructive text-sm'>{sttError}</p>}

                {sttResult && (
                  <div className='bg-muted/50 space-y-2 rounded-lg border p-3 text-sm'>
                    <p className='font-medium'>{sttResult.text || '(empty transcript)'}</p>
                    <div className='text-muted-foreground flex flex-wrap gap-3 text-xs'>
                      <span>Latency: {sttResult.ms} ms</span>
                      {sttResult.durationSec !== undefined && (
                        <span>Audio: {sttResult.durationSec.toFixed(2)} s</span>
                      )}
                      {sttResult.words && <span>Words: {sttResult.words.length}</span>}
                      <span>Cost: ${(sttResult.costUsd ?? 0).toFixed(5)}</span>
                    </div>
                    {lastWav && (
                      <div className='flex items-center gap-2 pt-1'>
                        <Button
                          type='button'
                          size='sm'
                          variant='secondary'
                          onClick={() => void handleAssessPronunciation()}
                          disabled={pronLoading}
                        >
                          {pronLoading ? (
                            <Icons.spinner className='mr-1.5 size-3.5 animate-spin' />
                          ) : (
                            <Icons.sparkles className='mr-1.5 size-3.5' />
                          )}
                          Assess Pronunciation
                        </Button>
                        {pronMs !== null && (
                          <span className='text-muted-foreground text-xs'>{pronMs} ms</span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* TTS Card */}
            <Card>
              <CardHeader>
                <CardTitle className='flex items-center gap-2 text-base'>
                  <Icons.volume className='size-4' />
                  Text-to-Speech (TTS)
                </CardTitle>
                <CardDescription>
                  Streams MP3 audio from /api/voice/tts and plays it directly in the browser.
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-4'>
                <Textarea
                  value={ttsText}
                  onChange={(e) => setTtsText(e.target.value)}
                  rows={3}
                  placeholder='Type English text to synthesize...'
                />
                <div className='flex flex-wrap items-center gap-3'>
                  <Select value={ttsVoice} onValueChange={(v) => v && setTtsVoice(v)}>
                    <SelectTrigger className='w-36'>
                      <SelectValue placeholder='Voice' />
                    </SelectTrigger>
                    <SelectContent>
                      {DEFAULT_VOICES.map((voice) => (
                        <SelectItem key={voice} value={voice}>
                          {voice}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button onClick={handleSpeak} disabled={ttsLoading}>
                    {ttsLoading ? (
                      <Icons.spinner className='mr-1.5 size-4 animate-spin' />
                    ) : (
                      <Icons.player className='mr-1.5 size-4' />
                    )}
                    Speak
                  </Button>
                  {ttsMeta && (
                    <span className='text-muted-foreground text-xs'>
                      {ttsMeta.ms} ms · {(ttsMeta.bytes / 1024).toFixed(1)} KB
                    </span>
                  )}
                </div>
                {ttsError && <p className='text-destructive text-sm'>{ttsError}</p>}
              </CardContent>
            </Card>
          </div>

          {pronResult && <PronunciationPanel assessment={pronResult} />}

          {/* Echo Streaming Chat Card */}
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center gap-2 text-base'>
                <Icons.chat className='size-4' />
                Echo LLM Stream
                {chatMs !== null && <Badge variant='outline'>{chatMs} ms</Badge>}
              </CardTitle>
              <CardDescription>
                Tests streaming text responses through /api/rooms/echo/reply.
              </CardDescription>
            </CardHeader>
            <CardContent className='space-y-4'>
              <div className='bg-muted/30 max-h-60 space-y-2 overflow-y-auto rounded-lg border p-3'>
                {messages.length === 0 ? (
                  <p className='text-muted-foreground text-sm'>
                    Send a short message to test streaming latency and conversational style.
                  </p>
                ) : (
                  messages.map((m, idx) => (
                    <div
                      key={`${m.role}-${idx}`}
                      className={
                        m.role === 'user'
                          ? 'bg-primary text-primary-foreground ml-auto max-w-[80%] rounded-lg px-3 py-2 text-sm'
                          : 'bg-background mr-auto max-w-[80%] rounded-lg border px-3 py-2 text-sm'
                      }
                    >
                      {m.content || '...'}
                    </div>
                  ))
                )}
              </div>
              <form onSubmit={handleEchoSend} className='flex gap-2'>
                <Input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder='Say something in English...'
                  disabled={chatLoading}
                />
                <Button type='submit' disabled={chatLoading}>
                  {chatLoading ? (
                    <Icons.spinner className='mr-1.5 size-4 animate-spin' />
                  ) : (
                    <Icons.send className='mr-1.5 size-4' />
                  )}
                  Send
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
