'use client';

import { useQueryClient } from '@tanstack/react-query';
import * as React from 'react';

import { useSession } from '@/components/session-provider';
import { API_URL } from '@/lib/api';

export type LiveState = 'live' | 'reconnecting' | 'offline';

const WORK_KEYS = [
  'items',
  'item',
  'clients',
  'client',
  'projects',
  'project',
  'notifications',
  'workspace',
  'activity',
  'overview',
  'reports',
  'timesheets',
  'timer',
  'calendar',
  'capacity',
  'analytics',
  'proposals',
  'portal',
  'portal-projects',
];

/**
 * Opens the SSE stream for the active workspace. Any change event clears the
 * queries work lists depend on, so every open tab stays in step. After a
 * reconnect everything refreshes, in case a change happened while offline.
 */
export function useLiveUpdates(): LiveState {
  const { workspace } = useSession();
  const queryClient = useQueryClient();
  const [state, setState] = React.useState<LiveState>(() =>
    typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'live',
  );
  const workspaceId = workspace?.id ?? '';
  const pendingRef = React.useRef<Set<string>>(new Set());
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasConnectedRef = React.useRef(false);

  const refreshAll = React.useCallback(() => {
    for (const key of WORK_KEYS) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
  }, [queryClient]);

  const scheduleRefresh = React.useCallback(() => {
    if (timerRef.current) return;
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      const types = pendingRef.current;
      pendingRef.current = new Set();
      void queryClient.invalidateQueries({ queryKey: ['items'] });
      void queryClient.invalidateQueries({ queryKey: ['item'] });
      void queryClient.invalidateQueries({ queryKey: ['overview'] });
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
      if (types.has('clients') || types.size === 0) {
        void queryClient.invalidateQueries({ queryKey: ['clients'] });
        void queryClient.invalidateQueries({ queryKey: ['client'] });
      }
      if (types.has('projects')) {
        void queryClient.invalidateQueries({ queryKey: ['projects'] });
        void queryClient.invalidateQueries({ queryKey: ['project'] });
      }
      if (types.has('time') || types.has('timesheets')) {
        void queryClient.invalidateQueries({ queryKey: ['timesheets'] });
        void queryClient.invalidateQueries({ queryKey: ['item'] });
      }
      if (types.has('timer')) void queryClient.invalidateQueries({ queryKey: ['timer'] });
      if (types.has('notifications')) {
        void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      }
      if (types.has('workspace')) {
        void queryClient.invalidateQueries({ queryKey: ['workspace'] });
        void queryClient.invalidateQueries({ queryKey: ['proposals'] });
      }
      if (types.has('comments')) void queryClient.invalidateQueries({ queryKey: ['item'] });
      for (const key of ['activity', 'calendar', 'capacity', 'portal', 'portal-projects']) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
    }, 250);
  }, [queryClient]);

  React.useEffect(() => {
    if (!workspaceId) return;
    let source: EventSource | null = null;
    let closed = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    function connect() {
      if (closed) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setState('offline');
        return;
      }
      const url = `${API_URL}/api/events?workspaceId=${encodeURIComponent(workspaceId)}`;
      source = new EventSource(url, { withCredentials: true });

      source.addEventListener('ready', () => {
        if (wasConnectedRef.current) refreshAll();
        wasConnectedRef.current = true;
        setState('live');
      });
      source.addEventListener('change', (event) => {
        try {
          const data = JSON.parse((event as MessageEvent).data) as { type?: string };
          if (data.type) pendingRef.current.add(data.type);
        } catch {
          // A malformed event still means something changed.
        }
        scheduleRefresh();
      });
      source.onerror = () => {
        source?.close();
        source = null;
        if (closed) return;
        wasConnectedRef.current = false;
        setState(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'reconnecting');
        retryTimer = setTimeout(connect, 4000);
      };
    }

    connect();

    function onOffline() {
      setState('offline');
      source?.close();
      source = null;
    }
    function onOnline() {
      setState((current) => (current === 'offline' ? 'reconnecting' : current));
      if (!source) {
        if (retryTimer) clearTimeout(retryTimer);
        connect();
      }
    }
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);

    return () => {
      closed = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      source?.close();
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [workspaceId, refreshAll, scheduleRefresh]);

  return state;
}
