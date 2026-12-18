'use client';

import { useQueryClient } from '@tanstack/react-query';
import { CloudOff, RefreshCw, Trash2, Wifi } from 'lucide-react';
import * as React from 'react';

import { Tooltip } from '@/components/ui/tooltip';
import { useToast } from '@/components/ui/toast';
import { useOfflineQueue } from '@/lib/offline';
import { useLiveUpdates } from '@/lib/use-live-updates';
import { cn } from '@/lib/utils';

/** Live connection state, the offline banner and the offline queue counter. */
export function LiveStatus() {
  const state = useLiveUpdates();
  const { items, online, clear } = useOfflineQueue();
  const queryClient = useQueryClient();
  const toast = useToast();

  React.useEffect(() => {
    function onFlushed() {
      for (const key of [
        'items',
        'item',
        'overview',
        'reports',
        'clients',
        'client',
        'timesheets',
        'timer',
        'notifications',
        'activity',
        'workspace',
        'proposals',
        'calendar',
        'capacity',
        'analytics',
      ]) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
    }
    window.addEventListener('saqrih-offline-flushed', onFlushed);
    return () => window.removeEventListener('saqrih-offline-flushed', onFlushed);
  }, [queryClient]);

  const effective = !online ? 'offline' : state;
  const label = effective === 'live' ? 'Live' : effective === 'offline' ? 'Offline' : 'Reconnecting';

  async function discardQueue() {
    await clear();
    toast.info('Offline changes discarded.');
  }

  return (
    <div className="flex items-center gap-1.5">
      {items.length > 0 ? (
        <span className="flex h-7 items-center gap-1 rounded-full border border-warning/30 bg-warning-soft px-2 text-[11px] font-medium text-warning">
          {items.length} waiting to sync
          <Tooltip label="Throw away the changes saved on this device while offline.">
            <button
              type="button"
              onClick={() => void discardQueue()}
              className="rounded p-0.5 hover:bg-warning/15"
              aria-label="Discard offline changes"
            >
              <Trash2 className="size-3" />
            </button>
          </Tooltip>
        </span>
      ) : null}
      <Tooltip
        side="bottom"
        label={
          effective === 'live'
            ? 'Live updates are on. Changes from your team show up without a refresh.'
            : effective === 'offline'
              ? 'You are offline. New tasks and timer stops are saved on this device and sync when you reconnect.'
              : 'Trying to reconnect to live updates.'
        }
      >
        <span
          className={cn(
            'flex h-7 items-center gap-1.5 rounded-full border px-2 text-[11px] font-medium',
            effective === 'live'
              ? 'border-success/25 bg-success-soft text-success'
              : effective === 'offline'
                ? 'border-danger/25 bg-danger-soft text-danger'
                : 'border-warning/25 bg-warning-soft text-warning',
          )}
        >
          {effective === 'live' ? (
            <Wifi className="size-3" aria-hidden />
          ) : effective === 'offline' ? (
            <CloudOff className="size-3" aria-hidden />
          ) : (
            <RefreshCw className="size-3 animate-spin" aria-hidden />
          )}
          <span className="hidden sm:inline">{label}</span>
        </span>
      </Tooltip>
    </div>
  );
}
