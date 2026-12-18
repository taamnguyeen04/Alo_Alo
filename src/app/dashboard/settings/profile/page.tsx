import { Suspense } from 'react';
import { HydrationBoundary, dehydrate, noop } from '@tanstack/react-query';
import { Skeleton } from '@/components/ui/skeleton';
import { getProfilePayload } from '@/features/profile/api/data';
import { profileQueries } from '@/features/profile/api/queries';
import { ProfileSettings } from '@/features/settings/components/profile-settings';
import { getQueryClient } from '@/lib/query-client';

export const metadata = {
  title: 'Learner Profile'
};

export default async function Page() {
  const queryClient = getQueryClient();
  void queryClient
    .query({
      ...profileQueries.detail(),
      queryFn: () => Promise.resolve(getProfilePayload())
    })
    .catch(noop);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <Suspense fallback={<Skeleton className='h-96 w-full' />}>
        <ProfileSettings />
      </Suspense>
    </HydrationBoundary>
  );
}
