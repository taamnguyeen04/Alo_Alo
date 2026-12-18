import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Icons } from '@/components/icons';

export const metadata = {
  title: 'Interview Room'
};

export default function InterviewRoomPage() {
  return (
    <PageContainer
      pageTitle='Interview Room'
      pageDescription='Practice AI/ML technical interviews in English with custom topics, JD and CV context.'
    >
      <Card>
        <CardHeader>
          <CardTitle className='flex items-center gap-2 text-base'>
            <Icons.briefcase className='size-4' />
            AI Technical Interview Simulator
          </CardTitle>
          <CardDescription>
            Configurable presets, dynamic follow-ups, Hint/Skip/Repeat controls and dual-axis
            Technical & English reports are scheduled for Phase 6.
          </CardDescription>
        </CardHeader>
        <CardContent className='text-muted-foreground text-sm'>
          Supports ML fundamentals, Deep Learning, NLP & LLMs, RAG & Agents, Computer Vision, MLOps
          and custom JD/CV uploads.
        </CardContent>
      </Card>
    </PageContainer>
  );
}
