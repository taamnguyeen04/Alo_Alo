import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Icons } from '@/components/icons';

export const metadata = {
  title: 'IELTS Room'
};

export default function IeltsRoomPage() {
  return (
    <PageContainer
      pageTitle='IELTS Room'
      pageDescription='Full IELTS Speaking mock test (Parts 1, 2 and 3) with four-criterion band estimation.'
    >
      <Card>
        <CardHeader>
          <CardTitle className='flex items-center gap-2 text-base'>
            <Icons.school className='size-4' />
            IELTS Speaking Mock Examiner
          </CardTitle>
          <CardDescription>
            Neutral examiner flow, Part 2 cue card with 1-minute prep and 2-minute long-turn timer,
            plus evidence-based band scoring are scheduled for Phase 7.
          </CardDescription>
        </CardHeader>
        <CardContent className='text-muted-foreground text-sm'>
          Practice a full timed mock test or drill Part 1, Part 2 or Part 3 individually.
        </CardContent>
      </Card>
    </PageContainer>
  );
}
