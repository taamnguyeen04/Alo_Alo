'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SettingsSection } from './settings-section';

export function ProfileSettings() {
  return (
    <SettingsSection
      title='Learner Profile'
      description='Your personal context from content/profile.md injected into every room prompt.'
    >
      <Card>
        <CardHeader>
          <CardTitle className='text-base'>Profile Markdown Editor</CardTitle>
          <CardDescription>
            Coming in Phase 3 — edit your goals, target IELTS band, AI topics and common mistakes
            saved directly to local content/profile.md.
          </CardDescription>
        </CardHeader>
        <CardContent className='text-muted-foreground text-sm'>
          Until then, a template is ready at <code>content/profile.example.md</code>.
        </CardContent>
      </Card>
    </SettingsSection>
  );
}
