import { ProfileSettings } from '@/features/settings/components/profile-settings';

export const metadata = {
  title: 'Learner Profile'
};

export default async function Page() {
  return <ProfileSettings />;
}
