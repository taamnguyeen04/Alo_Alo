import type { NavGroup } from '@/types';

const isDev = process.env.NODE_ENV === 'development';

export const navGroups: NavGroup[] = [
  {
    label: 'Practice',
    items: [
      {
        title: 'Chill Room',
        url: '/dashboard/chill',
        icon: 'coffee',
        shortcut: ['c', 'c'],
        items: []
      },
      {
        title: 'Interview Room',
        url: '/dashboard/interview',
        icon: 'briefcase',
        shortcut: ['i', 'i'],
        items: []
      },
      {
        title: 'IELTS Room',
        url: '/dashboard/ielts',
        icon: 'school',
        shortcut: ['e', 'e'],
        items: []
      }
    ]
  },
  {
    label: 'Progress',
    items: [
      {
        title: 'Overview',
        url: '/dashboard/overview',
        icon: 'dashboard',
        shortcut: ['d', 'd'],
        items: []
      },
      {
        title: 'History',
        url: '/dashboard/history',
        icon: 'history',
        shortcut: ['h', 'h'],
        items: []
      },
      {
        title: 'Vocabulary',
        url: '/dashboard/vocab',
        icon: 'book',
        shortcut: ['v', 'v'],
        items: []
      },
      {
        title: 'Anki Sprint',
        url: '/dashboard/anki',
        icon: 'cards',
        shortcut: ['a', 'a'],
        items: []
      }
    ]
  },
  {
    label: '',
    items: [
      {
        title: 'Settings',
        url: '/dashboard/settings',
        icon: 'settings',
        shortcut: ['s', 's'],
        items: []
      },
      ...(isDev
        ? [
            {
              title: 'Voice Lab',
              url: '/dashboard/dev/voice-lab',
              icon: 'flask' as const,
              items: []
            }
          ]
        : [])
    ]
  }
];
