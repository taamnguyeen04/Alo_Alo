import PageContainer from '@/components/layout/page-container';
import { VocabNotebook } from '@/features/vocab/components/vocab-notebook';

export const metadata = {
  title: 'Vocabulary'
};

export default function VocabPage() {
  return (
    <PageContainer
      pageTitle='Vocabulary'
      pageDescription='Personal notebook of English words and expressions with spoken sentence practice.'
    >
      <VocabNotebook />
    </PageContainer>
  );
}
