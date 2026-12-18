'use client';

import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Icons } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import type { MispronouncedWord, PronunciationResult } from '@/lib/ai/pronunciation/types';
import { cn } from '@/lib/utils';

interface PronunciationPanelProps {
  assessment?: PronunciationResult;
  onRerun?: () => Promise<void>;
  rerunning?: boolean;
}

function severityClasses(severity: MispronouncedWord['severity']): string {
  if (severity === 'high') {
    return 'border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/15';
  }
  if (severity === 'medium') {
    return 'border-primary/40 bg-primary/10 text-foreground hover:bg-primary/15';
  }
  return 'border-border bg-muted/60 text-foreground hover:bg-muted';
}

export function PronunciationPanel({
  assessment,
  onRerun,
  rerunning = false
}: PronunciationPanelProps) {
  const [playingWord, setPlayingWord] = useState<string | null>(null);
  const [pushingWord, setPushingWord] = useState<string | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  const handlePushWordToAnki = async (item: MispronouncedWord) => {
    setPushingWord(item.word);
    try {
      const res = await fetch('/api/anki/push-vocab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          term: item.word,
          meaning: item.issue,
          example: item.tip,
          tags: ['alo-pronunciation'],
          withAudio: true
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Không đẩy được sang Anki.');
      toast.success(`Đã đẩy "${item.word}" sang Anki (${data.deckName}) kèm audio chuẩn.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không kết nối được tới AnkiConnect.');
    } finally {
      setPushingWord(null);
    }
  };

  const playStandardPronunciation = async (word: string) => {
    const clean = word.trim();
    if (!clean) return;
    setPlayingWord(clean);
    try {
      const res = await fetch('/api/voice/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: clean,
          cacheKey: `pron-word-${clean.toLowerCase()}`
        })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error?.message || `TTS failed (${res.status})`);
      }
      const blob = await res.blob();
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;
      const audio = new Audio(url);
      audio.addEventListener(
        'ended',
        () => {
          setPlayingWord((curr) => (curr === clean ? null : curr));
        },
        { once: true }
      );
      await audio.play();
    } catch (err) {
      setPlayingWord(null);
      toast.error(err instanceof Error ? err.message : 'Không thể phát âm chuẩn qua TTS.');
    }
  };

  if (!assessment) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className='text-base'>No Acoustic Pronunciation Assessment Yet</CardTitle>
          <CardDescription>
            Pronunciation was estimated from the text transcript only. Audio assessment runs
            automatically on new IELTS sessions when enabled in Settings → Models &amp; Voice.
          </CardDescription>
        </CardHeader>
        {onRerun && (
          <CardContent>
            <Button type='button' size='sm' onClick={() => void onRerun()} disabled={rerunning}>
              {rerunning ? (
                <Icons.spinner className='mr-1.5 size-3.5 animate-spin' />
              ) : (
                <Icons.sparkles className='mr-1.5 size-3.5' />
              )}
              Run Pronunciation Assessment
            </Button>
          </CardContent>
        )}
      </Card>
    );
  }

  const providerLabel =
    assessment.provider === 'azure-speech' ? 'Azure Speech (Phoneme)' : 'OpenRouter Audio';

  return (
    <div className='space-y-4'>
      <Card>
        <CardHeader className='flex flex-row flex-wrap items-start justify-between gap-3'>
          <div className='space-y-1'>
            <div className='flex flex-wrap items-center gap-2'>
              <CardTitle className='text-base'>Acoustic Pronunciation Breakdown</CardTitle>
              <Badge variant='secondary'>{providerLabel}</Badge>
              <Badge variant='outline' className='capitalize'>
                {assessment.confidence} confidence
              </Badge>
              <Badge variant='default' className='tabular-nums'>
                Suggested Band {assessment.suggestedBand}
              </Badge>
            </div>
            <CardDescription>{assessment.summary}</CardDescription>
          </div>
          {onRerun && (
            <Button
              type='button'
              size='sm'
              variant='outline'
              onClick={() => void onRerun()}
              disabled={rerunning}
            >
              {rerunning ? (
                <Icons.spinner className='mr-1.5 size-3.5 animate-spin' />
              ) : (
                <Icons.refresh className='mr-1.5 size-3.5' />
              )}
              Re-assess
            </Button>
          )}
        </CardHeader>
        <CardContent className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
          <div className='space-y-1.5 rounded-lg border p-3'>
            <div className='flex items-center justify-between text-xs'>
              <span className='text-muted-foreground'>Overall</span>
              <span className='font-semibold tabular-nums'>{assessment.overallScore}/100</span>
            </div>
            <Progress value={assessment.overallScore} className='h-1.5' />
          </div>
          <div className='space-y-1.5 rounded-lg border p-3'>
            <div className='flex items-center justify-between text-xs'>
              <span className='text-muted-foreground'>Accuracy</span>
              <span className='font-semibold tabular-nums'>{assessment.accuracyScore}/100</span>
            </div>
            <Progress value={assessment.accuracyScore} className='h-1.5' />
          </div>
          <div className='space-y-1.5 rounded-lg border p-3'>
            <div className='flex items-center justify-between text-xs'>
              <span className='text-muted-foreground'>Fluency</span>
              <span className='font-semibold tabular-nums'>{assessment.fluencyScore}/100</span>
            </div>
            <Progress value={assessment.fluencyScore} className='h-1.5' />
          </div>
          <div className='space-y-1.5 rounded-lg border p-3'>
            <div className='flex items-center justify-between text-xs'>
              <span className='text-muted-foreground'>Prosody / Rhythm</span>
              <span className='font-semibold tabular-nums'>
                {assessment.prosodyScore !== undefined ? `${assessment.prosodyScore}/100` : '—'}
              </span>
            </div>
            <Progress value={assessment.prosodyScore ?? 0} className='h-1.5' />
          </div>
        </CardContent>
      </Card>

      {/* Highlighted Mispronounced Words (click to listen to standard TTS) */}
      <Card>
        <CardHeader>
          <CardTitle className='text-base'>
            Words to Practice ({assessment.mispronouncedWords.length})
          </CardTitle>
          <CardDescription>
            Click any highlighted word to hear standard English pronunciation via TTS.
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-4'>
          {assessment.mispronouncedWords.length === 0 ? (
            <p className='text-muted-foreground text-sm'>
              No major word-level pronunciation errors were flagged in this sample.
            </p>
          ) : (
            <>
              <div className='flex flex-wrap gap-2'>
                {assessment.mispronouncedWords.map((item, idx) => {
                  const isPlaying = playingWord === item.word;
                  return (
                    <button
                      key={`${item.word}-${idx}`}
                      type='button'
                      onClick={() => void playStandardPronunciation(item.word)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                        severityClasses(item.severity)
                      )}
                      title='Click to hear standard pronunciation'
                    >
                      {isPlaying ? (
                        <Icons.spinner className='size-3 animate-spin' />
                      ) : (
                        <Icons.volume className='size-3' />
                      )}
                      <span>{item.word}</span>
                      {item.accuracyScore !== undefined && (
                        <span className='opacity-75 tabular-nums'>{item.accuracyScore}%</span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className='grid gap-3 md:grid-cols-2'>
                {assessment.mispronouncedWords.map((item, idx) => (
                  <div
                    key={`${item.word}-detail-${idx}`}
                    className='space-y-1.5 rounded-lg border p-3'
                  >
                    <div className='flex items-center justify-between gap-2'>
                      <div className='flex flex-wrap items-center gap-2'>
                        <button
                          type='button'
                          onClick={() => void playStandardPronunciation(item.word)}
                          className='hover:text-primary inline-flex items-center gap-1.5 text-sm font-semibold'
                        >
                          <Icons.volume className='size-3.5' />
                          {item.word}
                        </button>
                        {item.heardAs && (
                          <span className='text-muted-foreground text-xs'>
                            heard as &ldquo;{item.heardAs}&rdquo;
                          </span>
                        )}
                        {item.phonemes && item.phonemes.length > 0 && (
                          <Badge variant='outline' className='font-mono text-[10px]'>
                            /{item.phonemes.join('')}/
                          </Badge>
                        )}
                      </div>
                      <div className='flex items-center gap-1'>
                        <Button
                          type='button'
                          size='icon'
                          variant='ghost'
                          className='size-6'
                          title='Push to Anki with TTS audio'
                          aria-label={`Push ${item.word} to Anki`}
                          disabled={pushingWord === item.word}
                          onClick={() => void handlePushWordToAnki(item)}
                        >
                          {pushingWord === item.word ? (
                            <Icons.spinner className='size-3 animate-spin' />
                          ) : (
                            <Icons.cards className='size-3' />
                          )}
                        </Button>
                        <Badge
                          variant={item.severity === 'high' ? 'destructive' : 'secondary'}
                          className='text-[10px] uppercase'
                        >
                          {item.severity}
                        </Badge>
                      </div>
                    </div>
                    <p className='text-xs leading-relaxed'>{item.issue}</p>
                    <p className='text-muted-foreground text-xs leading-relaxed'>Tip: {item.tip}</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Ending sounds, word stress, intonation */}
      {(assessment.endingSounds.length > 0 ||
        assessment.wordStress.length > 0 ||
        assessment.intonationNotes.length > 0) && (
        <div className='grid gap-4 md:grid-cols-3'>
          <Card>
            <CardHeader className='pb-2'>
              <CardTitle className='text-sm'>Ending Sounds</CardTitle>
            </CardHeader>
            <CardContent>
              {assessment.endingSounds.length === 0 ? (
                <p className='text-muted-foreground text-xs'>No specific issues noted.</p>
              ) : (
                <ul className='list-disc space-y-1 pl-4 text-xs'>
                  {assessment.endingSounds.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className='pb-2'>
              <CardTitle className='text-sm'>Word Stress</CardTitle>
            </CardHeader>
            <CardContent>
              {assessment.wordStress.length === 0 ? (
                <p className='text-muted-foreground text-xs'>No specific issues noted.</p>
              ) : (
                <ul className='list-disc space-y-1 pl-4 text-xs'>
                  {assessment.wordStress.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className='pb-2'>
              <CardTitle className='text-sm'>Intonation &amp; Rhythm</CardTitle>
            </CardHeader>
            <CardContent>
              {assessment.intonationNotes.length === 0 ? (
                <p className='text-muted-foreground text-xs'>No specific issues noted.</p>
              ) : (
                <ul className='list-disc space-y-1 pl-4 text-xs'>
                  {assessment.intonationNotes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
