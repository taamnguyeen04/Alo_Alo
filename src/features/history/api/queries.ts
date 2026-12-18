import { mutationOptions, queryOptions } from '@tanstack/react-query';
import { deleteHistorySession, fetchHistorySessions } from './service';
import type { HistoryFilters } from './types';

export const historyQueries = {
  all: () => ['sessions'] as const,
  list: (filters: HistoryFilters) =>
    queryOptions({
      queryKey: [...historyQueries.all(), 'list', filters] as const,
      queryFn: () => fetchHistorySessions(filters)
    })
};

export const historyMutations = {
  delete: () =>
    mutationOptions({
      mutationFn: (id: string) => deleteHistorySession(id)
    })
};
