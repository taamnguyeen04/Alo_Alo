import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Icons } from '@/components/icons';

export const metadata = {
  title: 'Vocabulary'
};

export default function VocabPage() {
  return (
    <PageContainer
      pageTitle='Vocabulary'
      pageDescription='Personal notebook of useful words and expressions saved from your sessions.'
    >
      <Card>
        <CardHeader>
          <CardTitle className='flex items-center gap-2 text-base'>
            <Icons.book className='size-4' />
            Vocabulary Notebook
          </CardTitle>
          <CardDescription>
            Searchable word bank and spoken sentence practice mode are scheduled for Phase 8.
          </CardDescription>
        </CardHeader>
        <CardContent className='text-muted-foreground text-sm'>
          New expressions from Chill summaries and IELTS reports will automatically collect here.
        </CardContent>
      </Card>
    </PageContainer>
  );
}
