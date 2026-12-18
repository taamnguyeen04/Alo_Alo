'use client';

import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function UserNav() {
  return (
    <Link
      href='/dashboard/settings'
      aria-label='Settings'
      title='Settings'
      className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'size-8 rounded-full')}
    >
      <span className='bg-primary/15 text-primary flex size-7 items-center justify-center rounded-full text-xs font-semibold'>
        Me
      </span>
    </Link>
  );
}
