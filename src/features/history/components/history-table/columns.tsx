'use client';

import Link from 'next/link';
import type { ColumnDef } from '@tanstack/react-table';
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header';
import { Icons } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import type { DataTableFeatures } from '@/lib/data-table-features';
import type { HistorySessionItem } from '../../api/types';
import { HistoryCellAction } from './cell-action';

export const ROOM_OPTIONS = [
  { value: 'chill', label: 'Chill Room' },
  { value: 'interview', label: 'Interview Room' },
  { value: 'ielts', label: 'IELTS Room' }
];

function formatSpeakingMs(ms: number): string {
  const totalSec = Math.round(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export const columns: ColumnDef<DataTableFeatures, HistorySessionItem>[] = [
  {
    id: 'startedAt',
    accessorKey: 'startedAt',
    header: ({ column }) => <DataTableColumnHeader column={column} label='Date' />,
    cell: ({ cell }) => (
      <span className='text-muted-foreground text-xs whitespace-nowrap tabular-nums'>
        {new Date(cell.getValue<string>()).toLocaleString()}
      </span>
    )
  },
  {
    id: 'room',
    accessorKey: 'room',
    enableSorting: false,
    header: ({ column }) => <DataTableColumnHeader column={column} label='Room' />,
    cell: ({ cell }) => {
      const room = cell.getValue<HistorySessionItem['room']>();
      return (
        <Badge variant='secondary' className='capitalize'>
          {room === 'ielts' ? 'IELTS' : room}
        </Badge>
      );
    },
    enableColumnFilter: true,
    meta: {
      label: 'Room',
      variant: 'multiSelect' as const,
      options: ROOM_OPTIONS
    }
  },
  {
    id: 'title',
    accessorKey: 'title',
    header: ({ column }) => <DataTableColumnHeader column={column} label='Title' />,
    cell: ({ row }) => (
      <Link href={`/dashboard/history/${row.original.id}`} className='font-medium hover:underline'>
        {row.original.title || `${row.original.room.toUpperCase()} session`}
      </Link>
    ),
    enableColumnFilter: true,
    meta: {
      label: 'Title',
      placeholder: 'Search sessions...',
      variant: 'text' as const,
      icon: Icons.text
    }
  },
  {
    id: 'speakingMs',
    accessorKey: 'speakingMs',
    header: ({ column }) => <DataTableColumnHeader column={column} label='Speaking' />,
    cell: ({ cell }) => (
      <span className='text-xs tabular-nums'>{formatSpeakingMs(cell.getValue<number>())}</span>
    )
  },
  {
    id: 'evaluationOverall',
    accessorKey: 'evaluationOverall',
    header: ({ column }) => <DataTableColumnHeader column={column} label='Score / Band' />,
    cell: ({ row }) => {
      const score = row.original.evaluationOverall;
      if (score === null) {
        return <span className='text-muted-foreground text-xs'>—</span>;
      }
      if (row.original.room === 'ielts') {
        return <Badge variant='default'>Band {score.toFixed(1)}</Badge>;
      }
      return <Badge variant='outline'>{score.toFixed(1)} / 10</Badge>;
    }
  },
  {
    id: 'costUsd',
    accessorKey: 'costUsd',
    header: ({ column }) => <DataTableColumnHeader column={column} label='Cost' />,
    cell: ({ cell }) => (
      <span className='text-muted-foreground font-mono text-xs tabular-nums'>
        ${cell.getValue<number>().toFixed(4)}
      </span>
    )
  },
  {
    id: 'actions',
    cell: ({ row }) => <HistoryCellAction data={row.original} />
  }
];
