import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Icons } from '@/components/icons';

export const metadata = {
  title: 'Chill Room'
};

export default function ChillRoomPage() {
  return (
    <PageContainer
      pageTitle='Chill Room'
      pageDescription='Hands-free casual English conversation with floating Picture-in-Picture mode.'
    >
      <Card>
        <CardHeader>
          <CardTitle className='flex items-center gap-2 text-base'>
            <Icons.coffee className='size-4' />
            Ready to build speaking reflexes
          </CardTitle>
          <CardDescription>
            Hands-free voice chat, Document Picture-in-Picture mini window and end-of-session
            mistake summary are scheduled for Phase 5.
          </CardDescription>
        </CardHeader>
        <CardContent className='text-muted-foreground text-sm'>
          Pick a casual topic or click Surprise me to talk naturally while working on other tasks.
        </CardContent>
      </Card>
    </PageContainer>
  );
}
