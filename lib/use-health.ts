'use client';

import { useQuery } from '@tanstack/react-query';

import { apiFetch } from './api';
import type { HealthResponse } from './types';

/** The API state. No workspace header: health is public. */
export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    staleTime: 30_000,
    retry: false,
    queryFn: () => apiFetch<HealthResponse>('/api/health', { noWorkspace: true }),
  });
}
