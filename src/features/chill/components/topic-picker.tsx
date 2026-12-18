'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Icons } from '@/components/icons';
import { cn } from '@/lib/utils';
import type { ChillTopic } from '../schemas';
import { CHILL_TOPICS, pickRandomTopic } from '../topics';

interface TopicPickerProps {
  selected: ChillTopic;
  onSelect: (topic: ChillTopic) => void;
  disabled?: boolean;
}

const CATEGORIES = ['All', ...Array.from(new Set(CHILL_TOPICS.map((t) => t.category)))];

export function TopicPicker({ selected, onSelect, disabled = false }: TopicPickerProps) {
  const [category, setCategory] = useState('All');
  const visible =
    category === 'All' ? CHILL_TOPICS : CHILL_TOPICS.filter((t) => t.category === category);

  return (
    <div className='space-y-3'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div className='flex flex-wrap gap-1.5'>
          {CATEGORIES.map((cat) => (
            <Button
              key={cat}
              type='button'
              size='sm'
              variant={category === cat ? 'secondary' : 'ghost'}
              onClick={() => setCategory(cat)}
              disabled={disabled}
              className='h-7 px-2.5 text-xs'
            >
              {cat}
            </Button>
          ))}
        </div>
        <Button
          type='button'
          size='sm'
          variant='outline'
          disabled={disabled}
          onClick={() => onSelect(pickRandomTopic(selected.id))}
          className='h-7 gap-1.5 text-xs'
        >
          <Icons.sparkles className='size-3.5' />
          Surprise me
        </Button>
      </div>

      <div className='flex max-h-40 flex-wrap gap-1.5 overflow-y-auto pr-1'>
        {visible.map((topic) => {
          const isSelected = topic.id === selected.id;
          return (
            <button
              key={topic.id}
              type='button'
              disabled={disabled}
              onClick={() => onSelect(topic)}
              className={cn(
                'rounded-full border px-3 py-1 text-xs transition-colors disabled:opacity-50',
                isSelected
                  ? 'bg-primary text-primary-foreground border-primary font-medium'
                  : 'bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              {topic.title}
            </button>
          );
        })}
      </div>
    </div>
  );
}
