import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SettingsSection } from '@/features/settings/components/settings-section';

export const metadata = {
  title: 'Models & Voice'
};

export default function AiSettingsPage() {
  return (
    <SettingsSection
      title='Models & Voice'
      description='Choose OpenRouter chat, evaluation, speech-to-text and text-to-speech models.'
    >
      <Card>
        <CardHeader>
          <CardTitle className='text-base'>AI Model & TTS Settings</CardTitle>
          <CardDescription>
            Defaults are read from <code>.env.local</code> and can be overridden via SQLite settings
            once Phase 3 and Phase 9 are completed.
          </CardDescription>
        </CardHeader>
        <CardContent className='text-muted-foreground text-sm'>
          Model picker, pricing preview and voice test playback will appear here.
        </CardContent>
      </Card>
    </SettingsSection>
  );
}
