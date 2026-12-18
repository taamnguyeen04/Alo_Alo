import PageContainer from '@/components/layout/page-container';
import { AnkiSprintRunner } from '@/features/anki/components/anki-sprint-runner';

export const metadata = {
  title: 'Anki Sprint'
};

export default function DashboardAnkiPage() {
  return (
    <PageContainer
      pageTitle='Anki Study Sprint'
      pageDescription='Fast flashcard & spoken active-recall sprints synced two-way with local Anki Desktop.'
    >
      <AnkiSprintRunner />
    </PageContainer>
  );
}
