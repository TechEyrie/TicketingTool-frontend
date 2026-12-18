'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';

import { useSession } from '@/components/session-provider';
import { apiFetch } from '@/lib/api';
import type { TimeEntry } from '@/lib/types';

export type RunningTimer = {
  entryId: string;
  itemId: string;
  reference: string;
  title: string;
  startedAt: number;
  billable: boolean;
  idle: boolean;
};

const IDLE_AFTER_MS = 10 * 60 * 1000;

/** The server is the source of truth: one running timer per person per workspace. */
export function useRunningTimer(): RunningTimer | null {
  const { workspace } = useSession();
  const workspaceId = workspace?.id ?? '';
  const query = useQuery({
    queryKey: ['timer', workspaceId],
    enabled: Boolean(workspaceId),
    refetchInterval: 30_000,
    queryFn: () => apiFetch<{ timer: TimeEntry | null }>('/api/timer'),
  });
  const timer = query.data?.timer ?? null;
  if (!timer) return null;
  const startedAt = timer.startedAt ? new Date(timer.startedAt).getTime() : Date.now();
  return {
    entryId: timer.id,
    itemId: timer.itemId,
    reference: timer.item?.reference ?? 'item',
    title: timer.item?.title ?? '',
    startedAt,
    billable: timer.billable !== false,
    idle: Date.now() - startedAt >= IDLE_AFTER_MS,
  };
}

export function useStartTimer() {
  const queryClient = useQueryClient();
  return React.useCallback(
    async (itemId: string, billable = true) => {
      await apiFetch('/api/timer/start', { method: 'POST', body: { itemId, billable } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['timer'] }),
        queryClient.invalidateQueries({ queryKey: ['timesheets'] }),
        queryClient.invalidateQueries({ queryKey: ['item'] }),
      ]);
    },
    [queryClient],
  );
}

export function useStopTimer() {
  const queryClient = useQueryClient();
  return React.useCallback(
    async (body: { minutes?: number; note?: string; billable?: boolean } = {}) => {
      const result = await apiFetch<{ entry: TimeEntry }>('/api/timer/stop', {
        method: 'POST',
        body,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['timer'] }),
        queryClient.invalidateQueries({ queryKey: ['timesheets'] }),
        queryClient.invalidateQueries({ queryKey: ['items'] }),
        queryClient.invalidateQueries({ queryKey: ['item'] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
        queryClient.invalidateQueries({ queryKey: ['reports'] }),
      ]);
      return result.entry;
    },
    [queryClient],
  );
}

export async function discardTimer(): Promise<void> {
  await apiFetch('/api/timer/discard', { method: 'POST' });
}

/** mm:ss (or h:mm:ss past an hour) for the header. */
export function timerClock(startedAt: number, now = Date.now()): string {
  const total = Math.max(0, Math.floor((now - startedAt) / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function timerMinutes(startedAt: number, now = Date.now()): number {
  return Math.max(1, Math.round((now - startedAt) / 60_000));
}
