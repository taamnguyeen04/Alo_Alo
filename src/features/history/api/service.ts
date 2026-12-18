import { apiClient, toSearchParams } from '@/lib/api-client';
import type { HistoryFilters, HistoryResponse } from './types';

export async function fetchHistorySessions(filters: HistoryFilters): Promise<HistoryResponse> {
  return apiClient<HistoryResponse>(`/sessions?${toSearchParams(filters)}`);
}

export async function deleteHistorySession(id: string): Promise<{ ok: boolean }> {
  return apiClient<{ ok: boolean }>(`/sessions/${id}`, { method: 'DELETE' });
}
