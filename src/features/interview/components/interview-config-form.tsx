'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Icons } from '@/components/icons';
import { useAppForm } from '@/lib/form';
import { apiClient } from '@/lib/api-client';
import rawTopics from '../../../../content/interview/topics.json';
import { InterviewConfigSchema, type InterviewConfig } from '../schemas';

interface PresetRow {
  id: string;
  name: string;
  room: string;
  config: InterviewConfig;
}

const TOPIC_OPTIONS = (rawTopics as Array<{ id: string; label: string }>).map((t) => ({
  value: t.id,
  label: t.label
}));

const LEVEL_OPTIONS = [
  { value: 'intern', label: 'Intern' },
  { value: 'junior', label: 'Junior' },
  { value: 'mid', label: 'Mid-level' },
  { value: 'senior', label: 'Senior' }
];

const QUESTION_TYPE_OPTIONS = [
  { value: 'concept', label: 'Concept (Theory)' },
  { value: 'practical', label: 'Practical (Scenarios)' },
  { value: 'system-design', label: 'System Design' },
  { value: 'behavioral', label: 'Behavioral (Projects)' }
];

const STRICTNESS_OPTIONS = [
  { value: 'friendly', label: 'Friendly (1 follow-up, helpful)' },
  { value: 'standard', label: 'Standard (2 follow-ups)' },
  { value: 'strict', label: 'Strict (3 follow-ups, probing)' }
];

const FEEDBACK_LANG_OPTIONS = [
  { value: 'vi', label: 'Tiếng Việt (English examples)' },
  { value: 'en', label: 'English' }
];

const DEFAULT_VALUES: InterviewConfig = {
  topics: ['nlp-llms', 'rag-agents'],
  level: 'junior',
  questionTypes: ['concept', 'practical'],
  questionCount: 5,
  strictness: 'standard',
  feedbackLanguage: 'vi',
  showPlanBeforeStart: false,
  customContext: {
    jd: '',
    cvText: '',
    notes: ''
  }
};

export function InterviewConfigForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [presetName, setPresetName] = useState('');
  const [uploadingCv, setUploadingCv] = useState(false);

  const presetsQuery = useQuery({
    queryKey: ['presets', 'interview'],
    queryFn: () => apiClient<{ items: PresetRow[] }>('/presets?room=interview')
  });

  const savePresetMutation = useMutation({
    mutationFn: (payload: { name: string; config: InterviewConfig }) =>
      apiClient<PresetRow>('/presets', {
        method: 'POST',
        body: JSON.stringify({ room: 'interview', name: payload.name, config: payload.config })
      }),
    onSuccess: () => {
      toast.success('Đã lưu preset phỏng vấn.');
      setPresetName('');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Không thể lưu preset.'),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['presets', 'interview'] })
  });

  const deletePresetMutation = useMutation({
    mutationFn: (id: string) => apiClient(`/presets/${id}`, { method: 'DELETE' }),
    onSuccess: () => toast.success('Đã xóa preset.'),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['presets', 'interview'] })
  });

  const form = useAppForm({
    defaultValues: DEFAULT_VALUES,
    validators: {
      onSubmit: ({ value }) => {
        const res = InterviewConfigSchema.safeParse(value);
        if (!res.success) {
          return res.error.issues[0]?.message ?? 'Invalid interview configuration';
        }
        return undefined;
      }
    },
    onSubmit: async ({ value }) => {
      try {
        const parsed = InterviewConfigSchema.parse(value);
        const res = await fetch('/api/rooms/interview/plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ config: parsed })
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error?.message || `Failed to generate plan (${res.status})`);
        }
        toast.success('Question plan ready! Entering interview room...');
        router.push(`/dashboard/interview/session/${data.sessionId}`);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to create interview plan');
      }
    }
  });

  const applyPreset = (preset: PresetRow) => {
    const parsed = InterviewConfigSchema.safeParse(preset.config);
    if (!parsed.success) return;
    const cfg = parsed.data;
    form.setFieldValue('topics', cfg.topics);
    form.setFieldValue('level', cfg.level);
    form.setFieldValue('questionTypes', cfg.questionTypes);
    form.setFieldValue('questionCount', cfg.questionCount);
    form.setFieldValue('strictness', cfg.strictness);
    form.setFieldValue('feedbackLanguage', cfg.feedbackLanguage);
    form.setFieldValue('showPlanBeforeStart', cfg.showPlanBeforeStart);
    form.setFieldValue('customContext.jd', cfg.customContext.jd ?? '');
    form.setFieldValue('customContext.cvText', cfg.customContext.cvText ?? '');
    form.setFieldValue('customContext.notes', cfg.customContext.notes ?? '');
    toast.success(`Loaded preset: ${preset.name}`);
  };

  const handleCvUpload = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    setUploadingCv(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/uploads/extract-text', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || 'CV extraction failed');
      }
      form.setFieldValue('customContext.cvText', data.text ?? '');
      toast.success(
        `Extracted ${data.charCount} chars from ${data.fileName}${data.truncated ? ' (truncated to 15k)' : ''}`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not read CV file');
    } finally {
      setUploadingCv(false);
      ev.target.value = '';
    }
  };

  return (
    <div className='space-y-6'>
      {/* Presets Strip */}
      <Card>
        <CardHeader>
          <CardTitle className='flex items-center gap-2 text-base'>
            <Icons.sparkles className='size-4' />
            Interview Presets
          </CardTitle>
          <CardDescription>
            Load a saved preset or customize your AI technical interview below.
          </CardDescription>
        </CardHeader>
        <CardContent className='flex flex-wrap gap-2'>
          {(presetsQuery.data?.items ?? []).map((preset) => (
            <div key={preset.id} className='flex items-center gap-1 rounded-lg border pr-1'>
              <Button
                type='button'
                variant='ghost'
                size='sm'
                onClick={() => applyPreset(preset)}
                className='h-8 text-xs'
              >
                {preset.name}
                <Badge variant='secondary' className='ml-1.5 text-[10px] uppercase'>
                  {preset.config.level}
                </Badge>
              </Button>
              <Button
                type='button'
                variant='ghost'
                size='icon'
                className='size-6'
                aria-label={`Delete preset ${preset.name}`}
                onClick={() => deletePresetMutation.mutate(preset.id)}
              >
                <Icons.close className='size-3' />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Main Config Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void form.handleSubmit();
        }}
        className='space-y-6'
      >
        <Card>
          <CardHeader>
            <CardTitle className='text-base'>Interview Setup</CardTitle>
            <CardDescription>
              Choose topics, seniority, question mix and interviewer strictness.
            </CardDescription>
          </CardHeader>
          <CardContent className='space-y-6'>
            <form.AppField
              name='topics'
              mode='array'
              children={(field) => (
                <field.CheckboxGroupField
                  label='AI / ML Topics'
                  required
                  options={TOPIC_OPTIONS}
                  className='grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4'
                />
              )}
            />

            <form.AppField
              name='questionTypes'
              mode='array'
              children={(field) => (
                <field.CheckboxGroupField
                  label='Question Types'
                  required
                  options={QUESTION_TYPE_OPTIONS}
                  className='grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4'
                />
              )}
            />

            <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
              <form.AppField
                name='level'
                children={(field) => (
                  <field.SelectField label='Seniority Level' required options={LEVEL_OPTIONS} />
                )}
              />
              <form.AppField
                name='strictness'
                children={(field) => (
                  <field.SelectField label='Strictness' required options={STRICTNESS_OPTIONS} />
                )}
              />
              <form.AppField
                name='feedbackLanguage'
                children={(field) => (
                  <field.SelectField
                    label='Report Language'
                    required
                    options={FEEDBACK_LANG_OPTIONS}
                  />
                )}
              />
              <form.AppField
                name='questionCount'
                children={(field) => (
                  <field.SliderField
                    label={`Number of Questions (${field.state.value})`}
                    min={3}
                    max={15}
                    step={1}
                  />
                )}
              />
            </div>

            <form.AppField
              name='showPlanBeforeStart'
              children={(field) => (
                <field.SwitchField
                  label='Show question plan preview before starting'
                  description='Keep off for realistic blind interviews.'
                />
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className='text-base'>Custom Context (Optional)</CardTitle>
            <CardDescription>
              Paste a Job Description, upload your CV (PDF/TXT/MD), or add study notes so questions
              probe your real projects.
            </CardDescription>
          </CardHeader>
          <CardContent className='space-y-4'>
            <form.AppField
              name='customContext.jd'
              children={(field) => (
                <field.TextareaField
                  label='Job Description (JD)'
                  placeholder='Paste target AI/ML role requirements here...'
                  rows={4}
                />
              )}
            />

            <div className='space-y-2'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <Label htmlFor='cv-file-upload'>CV / Resume (PDF, TXT, MD)</Label>
                <div className='flex items-center gap-2'>
                  <Input
                    id='cv-file-upload'
                    type='file'
                    accept='.pdf,.txt,.md,application/pdf,text/plain,text/markdown'
                    onChange={handleCvUpload}
                    disabled={uploadingCv}
                    className='h-8 w-64 text-xs'
                  />
                  {uploadingCv && <Icons.spinner className='size-4 animate-spin' />}
                </div>
              </div>
              <form.AppField
                name='customContext.cvText'
                children={(field) => (
                  <field.TextareaField
                    label='Extracted CV Text'
                    placeholder='Upload a CV file above or paste key projects here...'
                    rows={4}
                  />
                )}
              />
            </div>

            <form.AppField
              name='customContext.notes'
              children={(field) => (
                <field.TextareaField
                  label='Study Notes / Focus Areas'
                  placeholder='e.g. Focus heavily on HNSW indexing, DPO vs RLHF, and latency bottlenecks...'
                  rows={3}
                />
              )}
            />
          </CardContent>
        </Card>

        <div className='flex flex-wrap items-center justify-between gap-3'>
          <div className='flex items-center gap-2'>
            <Input
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder='New preset name...'
              className='w-52'
            />
            <Button
              type='button'
              variant='outline'
              disabled={!presetName.trim() || savePresetMutation.isPending}
              onClick={() => {
                const parsed = InterviewConfigSchema.safeParse(form.state.values);
                if (!parsed.success) {
                  toast.error(parsed.error.issues[0]?.message ?? 'Fix form errors first.');
                  return;
                }
                savePresetMutation.mutate({ name: presetName.trim(), config: parsed.data });
              }}
            >
              Save Preset
            </Button>
          </div>

          <form.AppForm>
            <form.SubmitButton>Generate Plan &amp; Start Interview</form.SubmitButton>
          </form.AppForm>
        </div>
      </form>
    </div>
  );
}
