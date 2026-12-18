import { redirect } from 'next/navigation';
import PageContainer from '@/components/layout/page-container';
import { ChillRoom } from '@/features/chill/components/chill-room';

export const metadata = {
  title: 'Chill Room'
};

type PageProps = {
  searchParams: Promise<{ mini?: string }>;
};

export default async function ChillRoomPage(props: PageProps) {
  const searchParams = await props.searchParams;
  if (searchParams.mini === '1') {
    redirect('/mini');
  }

  return (
    <PageContainer
      pageTitle='Chill Room'
      pageDescription='Hands-free casual English conversation with floating Picture-in-Picture mode.'
    >
      <ChillRoom />
    </PageContainer>
  );
}
