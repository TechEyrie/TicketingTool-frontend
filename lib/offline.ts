'use client';

import * as React from 'react';

import { apiFetch, readStoredWorkspace } from '@/lib/api';

const DB_NAME = 'saqrih-offline';
const STORE = 'queue';

export type OfflineQueueItem = {
  id: string;
  workspaceId: string;
  kind: 'create-item' | 'timer-stop';
  body: Record<string, unknown>;
  createdAt: number;
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open the offline queue.'));
  });
}

function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(STORE, mode);
        const request = run(transaction.objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        transaction.oncomplete = () => db.close();
      }),
  );
}

export function newClientKey(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // fall through
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export async function listQueue(): Promise<OfflineQueueItem[]> {
  try {
    const rows = await tx<OfflineQueueItem[]>('readonly', (store) => store.getAll() as IDBRequest<OfflineQueueItem[]>);
    return (rows ?? []).sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return [];
  }
}

export async function enqueueOffline(
  item: Omit<OfflineQueueItem, 'id' | 'createdAt' | 'workspaceId'> & { workspaceId?: string },
): Promise<OfflineQueueItem> {
  const workspaceId = item.workspaceId ?? readStoredWorkspace() ?? '';
  const row: OfflineQueueItem = {
    ...item,
    workspaceId,
    id: newClientKey(),
    createdAt: Date.now(),
  };
  await tx('readwrite', (store) => store.put(row));
  window.dispatchEvent(new Event('saqrih-offline-queue'));
  return row;
}

export async function removeQueueItem(id: string): Promise<void> {
  await tx('readwrite', (store) => store.delete(id));
  window.dispatchEvent(new Event('saqrih-offline-queue'));
}

let flushing = false;

/** Replays queued writes in order. Item creates carry a clientKey, so a retry never makes a twin. */
export async function flushQueue(): Promise<{ sent: number; failed: number }> {
  if (flushing) return { sent: 0, failed: 0 };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { sent: 0, failed: 0 };
  flushing = true;
  let sent = 0;
  let failed = 0;
  try {
    const rows = await listQueue();
    for (const row of rows) {
      try {
        if (row.kind === 'create-item') {
          await apiFetch('/api/items', {
            method: 'POST',
            body: { ...row.body, clientKey: row.body.clientKey ?? row.id },
            headers: row.workspaceId ? { 'x-workspace-id': row.workspaceId } : undefined,
          });
        } else if (row.kind === 'timer-stop') {
          await apiFetch('/api/timer/stop', {
            method: 'POST',
            body: row.body,
            headers: row.workspaceId ? { 'x-workspace-id': row.workspaceId } : undefined,
          });
        }
        await tx('readwrite', (store) => store.delete(row.id));
        sent += 1;
      } catch {
        failed += 1;
      }
    }
  } finally {
    flushing = false;
    window.dispatchEvent(new Event('saqrih-offline-queue'));
  }
  return { sent, failed };
}

export async function clearQueue(): Promise<void> {
  try {
    await tx('readwrite', (store) => store.clear());
  } finally {
    window.dispatchEvent(new Event('saqrih-offline-queue'));
  }
}

export function useOfflineQueue() {
  const [items, setItems] = React.useState<OfflineQueueItem[]>([]);
  const [online, setOnline] = React.useState(true);

  React.useEffect(() => {
    setOnline(typeof navigator === 'undefined' ? true : navigator.onLine !== false);
    let alive = true;
    const load = () => {
      void listQueue().then((rows) => {
        if (alive) setItems(rows);
      });
    };
    load();
    const onOnline = () => {
      setOnline(true);
      void flushQueue().then((result) => {
        if (result.sent > 0) load();
      });
    };
    const onOffline = () => setOnline(false);
    const onQueue = () => load();
    const onFocus = () => {
      if (navigator.onLine !== false) {
        void flushQueue().then((result) => {
          if (result.sent > 0) {
            load();
            window.dispatchEvent(new Event('saqrih-offline-flushed'));
          }
        });
      }
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('saqrih-offline-queue', onQueue);
    window.addEventListener('focus', onFocus);
    return () => {
      alive = false;
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('saqrih-offline-queue', onQueue);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  return { items, online, flush: flushQueue, clear: clearQueue, discard: removeQueueItem };
}
