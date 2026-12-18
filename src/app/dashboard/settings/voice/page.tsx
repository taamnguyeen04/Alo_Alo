import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SettingsSection } from '@/features/settings/components/settings-section';

export const metadata = {
  title: 'Mic & VAD'
};

export default function VoiceSettingsPage() {
  return (
    <SettingsSection
      title='Mic & VAD'
      description='Tune microphone device, headphones barge-in mode and silence detection.'
    >
      <Card>
        <CardHeader>
          <CardTitle className='text-base'>Microphone & Voice Activity Detection</CardTitle>
          <CardDescription>
            Microphone selector, live input meter, headphones mode and per-room silence timeout
            controls will be enabled after the Voice Engine is added.
          </CardDescription>
        </CardHeader>
        <CardContent className='text-muted-foreground text-sm'>
          Room silence defaults: Chill 900 ms · IELTS 1200 ms · Interview 1400 ms.
        </CardContent>
      </Card>
    </SettingsSection>
  );
}
