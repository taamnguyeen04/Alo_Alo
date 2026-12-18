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
  const isMini = searchParams.mini === '1';

  if (isMini) {
    return <ChillRoom miniOnly />;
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
