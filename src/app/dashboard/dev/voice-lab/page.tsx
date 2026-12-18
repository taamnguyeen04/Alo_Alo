import { notFound } from 'next/navigation';
import PageContainer from '@/components/layout/page-container';
import { VoiceLabClient } from '@/features/voice-lab/components/voice-lab-client';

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
      <VoiceLabClient />
    </PageContainer>
  );
}
