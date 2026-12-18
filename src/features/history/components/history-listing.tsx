import { Suspense } from 'react';
import { HydrationBoundary, dehydrate, noop } from '@tanstack/react-query';
import { getQueryClient } from '@/lib/query-client';
import { searchParamsCache } from '@/lib/searchparams';
import { getHistorySessions } from '../api/data';
import { historyQueries } from '../api/queries';
import { HistoryTable, HistoryTableSkeleton } from './history-table';

export default function HistoryListingPage() {
  const page = searchParamsCache.get('page');
  const pageLimit = searchParamsCache.get('perPage');
  const search = searchParamsCache.get('title');
  const rooms = searchParamsCache.get('room');
  const from = searchParamsCache.get('from');
  const to = searchParamsCache.get('to');
  const sort = searchParamsCache.get('sort');

  const filters = {
    page,
    limit: pageLimit,
    ...(search && { search }),
    ...(rooms && { rooms }),
    ...(from && { from }),
    ...(to && { to }),
    ...(sort.length > 0 && { sort: JSON.stringify(sort) })
  };

  const queryClient = getQueryClient();
  void queryClient
    .query({
      ...historyQueries.list(filters),
      queryFn: () => getHistorySessions(filters)
    })
    .catch(noop);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <Suspense fallback={<HistoryTableSkeleton />}>
        <HistoryTable />
      </Suspense>
    </HydrationBoundary>
  );
}
