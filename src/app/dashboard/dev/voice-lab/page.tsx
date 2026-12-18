import { notFound } from 'next/navigation';
import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Icons } from '@/components/icons';

export const metadata = {
  title: 'Voice Lab'
};

export default function VoiceLabPage() {
  if (process.env.NODE_ENV !== 'development') {
    notFound();
  }

  return (
    <PageContainer
      pageTitle='Voice Lab'
      pageDescription='Development sandbox for testing OpenRouter STT, TTS, LLM streaming and VAD.'
    >
      <Card>
        <CardHeader>
          <CardTitle className='flex items-center gap-2 text-base'>
            <Icons.flask className='size-4' />
            Developer Voice Sandbox
          </CardTitle>
          <CardDescription>
            Interactive STT recording, TTS playback, echo streaming and OpenRouter health status
            will be enabled in Phase 2.
          </CardDescription>
        </CardHeader>
        <CardContent className='text-muted-foreground text-sm'>
          Only visible in development mode.
        </CardContent>
      </Card>
    </PageContainer>
  );
}
