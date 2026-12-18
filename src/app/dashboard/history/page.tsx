import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Icons } from '@/components/icons';

export const metadata = {
  title: 'History'
};

export default function HistoryPage() {
  return (
    <PageContainer
      pageTitle='History'
      pageDescription='Review past speaking sessions, transcripts, audio recordings and evaluation reports.'
    >
      <Card>
        <CardHeader>
          <CardTitle className='flex items-center gap-2 text-base'>
            <Icons.history className='size-4' />
            Session History
          </CardTitle>
          <CardDescription>
            Filterable data table with room/date filters and session detail views is scheduled for
            Phase 8.
          </CardDescription>
        </CardHeader>
        <CardContent className='text-muted-foreground text-sm'>
          Completed Chill, Interview and IELTS sessions stored in SQLite will appear here.
        </CardContent>
      </Card>
    </PageContainer>
  );
}
