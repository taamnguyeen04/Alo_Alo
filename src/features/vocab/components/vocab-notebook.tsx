'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Icons } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import { audioBlobToWav16k } from '@/features/voice/lib/wav';
import { apiClient } from '@/lib/api-client';

interface VocabItem {
  id: string;
  term: string;
  meaning: string;
  example: string | null;
  sourceSessionId: string | null;
  reviewCount: number;
  createdAt: string;
}

interface ReviewFeedback {
  correct: boolean;
  usedTargetTerm: boolean;
  feedback: string;
  betterSentence: string;
}

export function VocabNotebook() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [newTerm, setNewTerm] = useState('');
  const [newMeaning, setNewMeaning] = useState('');
  const [newExample, setNewExample] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({ term: '', meaning: '', example: '' });
  const [pushingAnkiId, setPushingAnkiId] = useState<string | null>(null);

  // Spoken practice state
  const [practiceIdx, setPracticeIdx] = useState<number | null>(null);
  const [revealTerm, setRevealTerm] = useState(false);
  const [recording, setRecording] = useState(false);
  const [checking, setChecking] = useState(false);
  const [spokenSentence, setSpokenSentence] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState<ReviewFeedback | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const vocabQuery = useQuery({
    queryKey: ['vocab', search],
    queryFn: () =>
      apiClient<{ items: VocabItem[] }>(
        `/vocab${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`
      )
  });

  const items = vocabQuery.data?.items ?? [];
  const practiceItem = practiceIdx !== null ? (items[practiceIdx] ?? null) : null;

  const addMutation = useMutation({
    mutationFn: (payload: { term: string; meaning: string; example?: string }) =>
      apiClient<VocabItem>('/vocab', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      setNewTerm('');
      setNewMeaning('');
      setNewExample('');
      toast.success('Đã thêm từ mới vào sổ từ vựng.');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể thêm từ.'),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['vocab'] })
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      data
    }: {
      id: string;
      data: { term: string; meaning: string; example: string };
    }) => apiClient<VocabItem>(`/vocab/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    onSuccess: () => {
      setEditingId(null);
      toast.success('Đã cập nhật từ.');
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['vocab'] })
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient(`/vocab/${id}`, { method: 'DELETE' }),
    onSuccess: () => toast.success('Đã xóa từ.'),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['vocab'] })
  });

  const handlePushToAnki = async (item: VocabItem) => {
    setPushingAnkiId(item.id);
    try {
      const res = await fetch('/api/anki/push-vocab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          term: item.term,
          meaning: item.meaning,
          example: item.example || undefined,
          tags: ['alo-vocab'],
          withAudio: true
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Không thể đẩy thẻ sang Anki.');
      toast.success(
        `Đã đẩy "${item.term}" sang deck "${data.deckName}"${data.hasAudio ? ' (kèm audio TTS)' : ''}.`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể kết nối tới AnkiConnect.');
    } finally {
      setPushingAnkiId(null);
    }
  };

  const evaluateSentence = async (word: VocabItem, sentence: string) => {
    setChecking(true);
    try {
      const res = await fetch('/api/vocab/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vocabId: word.id, sentence })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Review failed');
      setReviewFeedback(data.result as ReviewFeedback);
      setRevealTerm(true);
      void queryClient.invalidateQueries({ queryKey: ['vocab'] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không chấm được câu ví dụ.');
    } finally {
      setChecking(false);
    }
  };

  const startVoiceRecord = async () => {
    if (!practiceItem) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      chunksRef.current = [];
      const rec = new MediaRecorder(stream);
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const raw = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        setChecking(true);
        try {
          const { wav } = await audioBlobToWav16k(raw);
          const fd = new FormData();
          fd.append('file', new File([wav], 'vocab-review.wav', { type: 'audio/wav' }));
          const sttRes = await fetch('/api/voice/stt', { method: 'POST', body: fd });
          const sttData = await sttRes.json();
          if (!sttRes.ok) throw new Error(sttData?.error?.message || 'STT failed');
          const text = String(sttData.text ?? '').trim();
          setSpokenSentence(text);
          if (!text) {
            toast.warning('Không nghe rõ câu nói. Hãy thử nói lại.');
            setChecking(false);
            return;
          }
          await evaluateSentence(practiceItem, text);
        } catch (err) {
          toast.error(err instanceof Error ? err.message : 'Lỗi thu âm kiểm tra từ.');
          setChecking(false);
        }
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      toast.error('Không thể mở micro. Bạn có thể gõ câu thay thế bên dưới.');
    }
  };

  const stopVoiceRecord = () => {
    recorderRef.current?.stop();
    recorderRef.current = null;
    setRecording(false);
  };

  return (
    <div className='space-y-6'>
      {/* Spoken Practice Mode Card */}
      <Card>
        <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-3'>
          <div>
            <CardTitle className='flex items-center gap-2 text-base'>
              <Icons.mic className='size-4' />
              Spoken Vocabulary Practice
            </CardTitle>
            <CardDescription>
              See the meaning, speak a natural English sentence using the word, and get instant AI
              feedback.
            </CardDescription>
          </div>
          {practiceItem ? (
            <Button
              size='sm'
              variant='outline'
              onClick={() => {
                setPracticeIdx(null);
                setReviewFeedback(null);
                setSpokenSentence('');
                setRevealTerm(false);
              }}
            >
              Close Practice
            </Button>
          ) : (
            <Button
              size='sm'
              disabled={items.length === 0}
              onClick={() => {
                setPracticeIdx(0);
                setReviewFeedback(null);
                setSpokenSentence('');
                setRevealTerm(false);
              }}
            >
              <Icons.player className='mr-1.5 size-3.5' />
              Start Spoken Review ({items.length})
            </Button>
          )}
        </CardHeader>

        {practiceItem && (
          <CardContent className='space-y-4'>
            <div className='bg-muted/40 space-y-2 rounded-lg border p-4'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <Badge variant='secondary'>
                  Card {(practiceIdx ?? 0) + 1} / {items.length} · Reviewed{' '}
                  {practiceItem.reviewCount}x
                </Badge>
                <Button
                  type='button'
                  size='sm'
                  variant='ghost'
                  onClick={() => setRevealTerm((v) => !v)}
                >
                  {revealTerm ? 'Hide Term' : 'Show Hint'}
                </Button>
              </div>
              <p className='text-lg font-semibold'>{practiceItem.meaning}</p>
              {revealTerm && (
                <p className='text-primary text-sm font-medium'>Target term: {practiceItem.term}</p>
              )}
            </div>

            <div className='flex flex-wrap items-center gap-2'>
              {!recording ? (
                <Button onClick={startVoiceRecord} disabled={checking}>
                  {checking ? (
                    <Icons.spinner className='mr-1.5 size-4 animate-spin' />
                  ) : (
                    <Icons.mic className='mr-1.5 size-4' />
                  )}
                  Speak a Sentence
                </Button>
              ) : (
                <Button variant='destructive' onClick={stopVoiceRecord}>
                  <Icons.stop className='mr-1.5 size-4' />
                  Stop &amp; Check
                </Button>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (spokenSentence.trim())
                    void evaluateSentence(practiceItem, spokenSentence.trim());
                }}
                className='flex flex-1 gap-2'
              >
                <Input
                  value={spokenSentence}
                  onChange={(e) => setSpokenSentence(e.target.value)}
                  placeholder='Or type a sentence using this expression...'
                  disabled={checking}
                />
                <Button
                  type='submit'
                  variant='secondary'
                  disabled={checking || !spokenSentence.trim()}
                >
                  Check
                </Button>
              </form>

              <Button
                type='button'
                variant='outline'
                onClick={() => {
                  setPracticeIdx(((practiceIdx ?? 0) + 1) % items.length);
                  setReviewFeedback(null);
                  setSpokenSentence('');
                  setRevealTerm(false);
                }}
              >
                Next Word
              </Button>
            </div>

            {reviewFeedback && (
              <div className='bg-muted/30 space-y-1.5 rounded-lg border p-3 text-sm'>
                <div className='flex items-center gap-2'>
                  <Badge variant={reviewFeedback.correct ? 'default' : 'destructive'}>
                    {reviewFeedback.correct ? 'Natural & Correct' : 'Needs Adjustment'}
                  </Badge>
                  {!reviewFeedback.usedTargetTerm && (
                    <Badge variant='outline'>Target expression not detected</Badge>
                  )}
                </div>
                <p>{reviewFeedback.feedback}</p>
                <p className='text-muted-foreground text-xs'>
                  Suggested:{' '}
                  <span className='text-foreground font-medium'>
                    {reviewFeedback.betterSentence}
                  </span>
                </p>
              </div>
            )}
          </CardContent>
        )}
      </Card>

      {/* Add Word Bar */}
      <Card>
        <CardHeader>
          <CardTitle className='text-base'>Add Vocabulary</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newTerm.trim() || !newMeaning.trim()) return;
              addMutation.mutate({
                term: newTerm.trim(),
                meaning: newMeaning.trim(),
                example: newExample.trim() || undefined
              });
            }}
            className='grid gap-2 md:grid-cols-4'
          >
            <Input
              value={newTerm}
              onChange={(e) => setNewTerm(e.target.value)}
              placeholder='English word / phrase'
              required
            />
            <Input
              value={newMeaning}
              onChange={(e) => setNewMeaning(e.target.value)}
              placeholder='Vietnamese meaning'
              required
            />
            <Input
              value={newExample}
              onChange={(e) => setNewExample(e.target.value)}
              placeholder='Example sentence (optional)'
            />
            <Button type='submit' disabled={addMutation.isPending}>
              <Icons.add className='mr-1.5 size-4' />
              Add Word
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Searchable Table */}
      <Card>
        <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-3'>
          <div>
            <CardTitle className='text-base'>Saved Expressions ({items.length})</CardTitle>
            <CardDescription>
              Collected from Chill summaries, IELTS reports, or added manually.
            </CardDescription>
          </div>
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder='Search words or meanings...'
            className='w-64'
          />
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Term</TableHead>
                <TableHead>Meaning</TableHead>
                <TableHead>Example</TableHead>
                <TableHead>Reviews</TableHead>
                <TableHead>Source</TableHead>
                <TableHead className='w-28 text-right'>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className='text-muted-foreground py-8 text-center text-sm'>
                    No vocabulary saved yet.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((item) => {
                  const isEditing = editingId === item.id;
                  return (
                    <TableRow key={item.id}>
                      <TableCell className='font-medium'>
                        {isEditing ? (
                          <Input
                            value={editDraft.term}
                            onChange={(e) => setEditDraft({ ...editDraft, term: e.target.value })}
                            className='h-8'
                          />
                        ) : (
                          item.term
                        )}
                      </TableCell>
                      <TableCell>
                        {isEditing ? (
                          <Input
                            value={editDraft.meaning}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, meaning: e.target.value })
                            }
                            className='h-8'
                          />
                        ) : (
                          item.meaning
                        )}
                      </TableCell>
                      <TableCell className='text-muted-foreground max-w-xs text-xs'>
                        {isEditing ? (
                          <Input
                            value={editDraft.example}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, example: e.target.value })
                            }
                            className='h-8'
                          />
                        ) : (
                          item.example || '—'
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant='outline' className='tabular-nums'>
                          {item.reviewCount}
                        </Badge>
                      </TableCell>
                      <TableCell className='text-xs'>
                        {item.sourceSessionId ? (
                          <Link
                            href={`/dashboard/history/${item.sourceSessionId}`}
                            className='text-primary hover:underline'
                          >
                            Session
                          </Link>
                        ) : (
                          <span className='text-muted-foreground'>Manual</span>
                        )}
                      </TableCell>
                      <TableCell className='text-right'>
                        {isEditing ? (
                          <div className='flex justify-end gap-1'>
                            <Button
                              size='icon'
                              variant='ghost'
                              className='size-7'
                              aria-label='Save'
                              onClick={() =>
                                updateMutation.mutate({ id: item.id, data: editDraft })
                              }
                            >
                              <Icons.check className='size-3.5' />
                            </Button>
                            <Button
                              size='icon'
                              variant='ghost'
                              className='size-7'
                              aria-label='Cancel'
                              onClick={() => setEditingId(null)}
                            >
                              <Icons.close className='size-3.5' />
                            </Button>
                          </div>
                        ) : (
                          <div className='flex justify-end gap-1'>
                            <Button
                              size='icon'
                              variant='ghost'
                              className='size-7'
                              aria-label={`Push ${item.term} to Anki`}
                              title='Push to Anki Desktop (with TTS audio)'
                              disabled={pushingAnkiId === item.id}
                              onClick={() => void handlePushToAnki(item)}
                            >
                              {pushingAnkiId === item.id ? (
                                <Icons.spinner className='size-3.5 animate-spin' />
                              ) : (
                                <Icons.cards className='size-3.5' />
                              )}
                            </Button>
                            <Button
                              size='icon'
                              variant='ghost'
                              className='size-7'
                              aria-label={`Edit ${item.term}`}
                              onClick={() => {
                                setEditingId(item.id);
                                setEditDraft({
                                  term: item.term,
                                  meaning: item.meaning,
                                  example: item.example ?? ''
                                });
                              }}
                            >
                              <Icons.edit className='size-3.5' />
                            </Button>
                            <Button
                              size='icon'
                              variant='ghost'
                              className='size-7'
                              aria-label={`Delete ${item.term}`}
                              onClick={() => deleteMutation.mutate(item.id)}
                            >
                              <Icons.trash className='size-3.5' />
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
