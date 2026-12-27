export interface ApiErrorBody {
  code?: string;
  message?: string;
  details?: Record<string, string | string[]>;
  timestamp?: string;
  traceId?: string;
}

export type ConnectionMode = 'LIVE' | 'RECONNECTING' | 'POLLING' | 'DISCONNECTED';

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
