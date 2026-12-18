'use client';

import { useState } from 'react';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { profileMutations, profileQueries } from '@/features/profile/api/queries';
import { SettingsSection } from './settings-section';

export function ProfileSettings() {
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(profileQueries.detail());
  const [draft, setDraft] = useState<string | null>(null);
  const content = draft ?? data.content;
  const isDirty = draft !== null && draft !== data.content;

  const saveMutation = useMutation({
    ...profileMutations.update(),
    onSuccess: (saved) => {
      setDraft(null);
      queryClient.setQueryData(profileQueries.detail().queryKey, saved);
      toast.success('Đã lưu learner profile vào content/profile.md');
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Không thể lưu profile.');
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: profileQueries.all() });
    }
  });

  const resetMutation = useMutation({
    ...profileMutations.reset(),
    onSuccess: (saved) => {
      setDraft(null);
      queryClient.setQueryData(profileQueries.detail().queryKey, saved);
      toast.success('Đã khôi phục nội dung từ content/profile.example.md');
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Không thể khôi phục profile.');
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: profileQueries.all() });
    }
  });

  return (
    <SettingsSection
      title='Learner Profile'
      description='Saved locally in content/profile.md (gitignored) and injected into every room system prompt as <learner_profile>.'
    >
      <div className='space-y-4'>
        <Textarea
          value={content}
          onChange={(e) => setDraft(e.target.value)}
          rows={18}
          className='font-mono text-sm leading-relaxed'
          placeholder='# Learner profile...'
        />
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <p className='text-muted-foreground text-xs'>
            Last saved: {new Date(data.updatedAt).toLocaleString()}
          </p>
          <div className='flex items-center gap-2'>
            <Button
              type='button'
              variant='outline'
              size='sm'
              onClick={() => resetMutation.mutate()}
              disabled={resetMutation.isPending || saveMutation.isPending}
            >
              <Icons.refresh className='mr-1.5 size-3.5' />
              Reset to example
            </Button>
            <Button
              type='button'
              size='sm'
              onClick={() => saveMutation.mutate(content)}
              disabled={!isDirty || saveMutation.isPending}
            >
              {saveMutation.isPending ? (
                <Icons.spinner className='mr-1.5 size-3.5 animate-spin' />
              ) : (
                <Icons.check className='mr-1.5 size-3.5' />
              )}
              Save profile
            </Button>
          </div>
        </div>
      </div>
    </SettingsSection>
  );
}
