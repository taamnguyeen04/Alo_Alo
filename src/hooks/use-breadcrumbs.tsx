'use client';

import { usePathname } from 'next/navigation';
import { useMemo } from 'react';

type BreadcrumbItem = {
  title: string;
  link: string;
};

const routeMapping: Record<string, BreadcrumbItem[]> = {
  '/dashboard': [{ title: 'Dashboard', link: '/dashboard' }],
  '/dashboard/chill': [
    { title: 'Practice', link: '/dashboard/chill' },
    { title: 'Chill Room', link: '/dashboard/chill' }
  ],
  '/dashboard/interview': [
    { title: 'Practice', link: '/dashboard/chill' },
    { title: 'Interview Room', link: '/dashboard/interview' }
  ],
  '/dashboard/ielts': [
    { title: 'Practice', link: '/dashboard/chill' },
    { title: 'IELTS Room', link: '/dashboard/ielts' }
  ],
  '/dashboard/overview': [
    { title: 'Progress', link: '/dashboard/overview' },
    { title: 'Overview', link: '/dashboard/overview' }
  ],
  '/dashboard/history': [
    { title: 'Progress', link: '/dashboard/overview' },
    { title: 'History', link: '/dashboard/history' }
  ],
  '/dashboard/vocab': [
    { title: 'Progress', link: '/dashboard/overview' },
    { title: 'Vocabulary', link: '/dashboard/vocab' }
  ],
  '/dashboard/anki': [
    { title: 'Progress', link: '/dashboard/overview' },
    { title: 'Anki Sprint', link: '/dashboard/anki' }
  ],
  '/dashboard/dev/voice-lab': [
    { title: 'Dev', link: '/dashboard/dev/voice-lab' },
    { title: 'Voice Lab', link: '/dashboard/dev/voice-lab' }
  ],
  '/dashboard/settings/profile': [
    { title: 'Settings', link: '/dashboard/settings' },
    { title: 'Learner Profile', link: '/dashboard/settings/profile' }
  ],
  '/dashboard/settings/ai': [
    { title: 'Settings', link: '/dashboard/settings' },
    { title: 'Models & Voice', link: '/dashboard/settings/ai' }
  ],
  '/dashboard/settings/voice': [
    { title: 'Settings', link: '/dashboard/settings' },
    { title: 'Mic & VAD', link: '/dashboard/settings/voice' }
  ],
  '/dashboard/settings/anki': [
    { title: 'Settings', link: '/dashboard/settings' },
    { title: 'Anki', link: '/dashboard/settings/anki' }
  ],
  '/dashboard/settings/general': [
    { title: 'Settings', link: '/dashboard/settings' },
    { title: 'General & Data', link: '/dashboard/settings/general' }
  ],
  '/dashboard/settings/appearance': [
    { title: 'Settings', link: '/dashboard/settings' },
    { title: 'Appearance', link: '/dashboard/settings/appearance' }
  ]
};

export function useBreadcrumbs() {
  const pathname = usePathname();

  const breadcrumbs = useMemo(() => {
    if (routeMapping[pathname]) {
      return routeMapping[pathname];
    }

    const segments = pathname.split('/').filter(Boolean);
    return segments.map((segment, index) => {
      const path = `/${segments.slice(0, index + 1).join('/')}`;
      return {
        title: segment.charAt(0).toUpperCase() + segment.slice(1),
        link: path
      };
    });
  }, [pathname]);

  return breadcrumbs;
}
