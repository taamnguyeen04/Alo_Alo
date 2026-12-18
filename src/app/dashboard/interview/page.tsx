import PageContainer from '@/components/layout/page-container';
import { InterviewConfigForm } from '@/features/interview/components/interview-config-form';

export const metadata = {
  title: 'Interview Room'
};

export default function InterviewRoomPage() {
  return (
    <PageContainer
      pageTitle='Interview Room'
      pageDescription='Practice AI/ML technical interviews in English with customizable topics, JD, CV and dual-axis scoring.'
    >
      <InterviewConfigForm />
    </PageContainer>
  );
}
