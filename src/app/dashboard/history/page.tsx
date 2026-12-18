import type { SearchParams } from 'nuqs/server';
import PageContainer from '@/components/layout/page-container';
import HistoryListingPage from '@/features/history/components/history-listing';
import { searchParamsCache } from '@/lib/searchparams';

export const metadata = {
  title: 'History'
};

type PageProps = { searchParams: Promise<SearchParams> };

export default async function HistoryPage(props: PageProps) {
  const searchParams = await props.searchParams;
  searchParamsCache.parse(searchParams);

  return (
    <PageContainer
      pageTitle='History'
      pageDescription='Review past speaking sessions, transcripts, audio playback and evaluation reports.'
    >
      <HistoryListingPage />
    </PageContainer>
  );
}
