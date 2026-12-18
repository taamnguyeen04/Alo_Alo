'use client';

import { useDeferredValue } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { DataTable } from '@/components/data-table/data-table';
import { DataTableToolbar } from '@/components/data-table/data-table-toolbar';
import { Input } from '@/components/ui/input';
import { useDataTable } from '@/hooks/use-data-table';
import {
  getColumnFilterParser,
  getSortingStateParser,
  serializeColumnFilter
} from '@/lib/data-table-parsers';
import type { ColumnFilterItem } from '@/lib/data-table-types';
import { cn } from '@/lib/utils';
import { historyQueries } from '../../api/queries';
import { columns } from './columns';

const urlValue = (filters: ColumnFilterItem[] | null) =>
  filters?.[0] ? serializeColumnFilter(filters[0]) : undefined;

export function HistoryTable() {
  const [params, setParams] = useQueryStates({
    page: parseAsInteger.withDefault(1),
    perPage: parseAsInteger.withDefault(10),
    title: getColumnFilterParser('title', 'text'),
    room: getColumnFilterParser('room', 'multiSelect'),
    from: parseAsString,
    to: parseAsString,
    sort: getSortingStateParser().withDefault([])
  });

  const filters = {
    page: params.page,
    limit: params.perPage,
    ...(urlValue(params.title) && { search: urlValue(params.title) }),
    ...(urlValue(params.room) && { rooms: urlValue(params.room) }),
    ...(params.from && { from: params.from }),
    ...(params.to && { to: params.to }),
    ...(params.sort.length > 0 && { sort: JSON.stringify(params.sort) })
  };

  const key = JSON.stringify(filters);
  const shownKey = useDeferredValue(key);
  const isStale = key !== shownKey;
  const { data } = useSuspenseQuery(historyQueries.list(JSON.parse(shownKey) as typeof filters));

  const pageCount = Math.max(1, Math.ceil(data.total_items / params.perPage));

  const { table } = useDataTable({
    data: data.items,
    columns,
    pageCount,
    shallow: true,
    debounceMs: 400,
    initialState: {
      columnPinning: { start: [], end: ['actions'] }
    }
  });

  return (
    <DataTable
      table={table}
      aria-busy={isStale}
      className={cn('transition-opacity', isStale && 'opacity-60 delay-150')}
    >
      <DataTableToolbar table={table}>
        <div className='flex items-center gap-1.5'>
          <Input
            type='date'
            aria-label='From date'
            value={params.from ?? ''}
            onChange={(e) => void setParams({ from: e.target.value || null, page: 1 })}
            className='h-8 w-36 text-xs'
          />
          <Input
            type='date'
            aria-label='To date'
            value={params.to ?? ''}
            onChange={(e) => void setParams({ to: e.target.value || null, page: 1 })}
            className='h-8 w-36 text-xs'
          />
        </div>
      </DataTableToolbar>
    </DataTable>
  );
}

export function HistoryTableSkeleton() {
  return (
    <div className='flex flex-1 animate-pulse flex-col gap-4'>
      <div className='bg-muted h-10 w-full rounded' />
      <div className='bg-muted h-96 w-full rounded-lg' />
      <div className='bg-muted h-10 w-full rounded' />
    </div>
  );
}
