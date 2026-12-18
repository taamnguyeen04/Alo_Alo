import PageContainer from '@/components/layout/page-container';
import { getOverviewAnalytics } from '@/features/progress/api/data';
import { OverviewDashboard } from '@/features/progress/components/overview-dashboard';

export const metadata = {
  title: 'Overview'
};

export default async function OverviewPage() {
  const analytics = await getOverviewAnalytics();

  return (
    <PageContainer
      pageTitle='Overview'
      pageDescription='Real speaking minutes, daily streak, IELTS band progression, AI interview scores and recurring mistakes.'
    >
      <OverviewDashboard data={analytics} />
    </PageContainer>
  );
}
