export interface HistorySessionItem {
  id: string;
  room: 'chill' | 'interview' | 'ielts';
  title: string | null;
  status: 'active' | 'completed' | 'abandoned';
  startedAt: string;
  endedAt: string | null;
  speakingMs: number;
  costUsd: number;
  evaluationOverall: number | null;
  evaluationKind: string | null;
}

export type HistoryFilters = {
  page?: number;
  limit?: number;
  search?: string;
  rooms?: string;
  from?: string;
  to?: string;
  sort?: string;
};

export interface HistoryResponse {
  items: HistorySessionItem[];
  total_items: number;
  page: number;
  limit: number;
}
