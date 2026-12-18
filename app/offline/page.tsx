'use client';

import { WifiOff } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';

import { useOfflineQueue } from '@/lib/offline';

export default function OfflinePage() {
  const { items, online } = useOfflineQueue();

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 text-foreground">
      <div className="w-full max-w-md rounded-[14px] border border-border bg-surface p-6 text-center shadow-soft">
        <WifiOff className="mx-auto size-9 text-muted-foreground" aria-hidden />
        <h1 className="mt-3 text-[19px] font-semibold tracking-[-0.02em]">
          {online ? 'You are back online' : 'You are offline'}
        </h1>
        <p className="mt-1.5 text-[13px] leading-5 text-muted-foreground">
          {online
            ? 'Pages load as normal. Anything you queued is sent automatically.'
            : 'This page is not saved on this device yet. Tasks you already opened stay readable, and new tasks and timer stops wait here until the connection returns.'}
        </p>
        {items.length > 0 ? (
          <p className="mt-3 rounded-[8px] border border-border bg-surface-muted/40 px-3 py-2 text-[12.5px]">
            {items.length} change{items.length === 1 ? '' : 's'} waiting to sync.
          </p>
        ) : null}
        <Link
          href="/overview"
          className="mt-4 inline-flex h-9 items-center justify-center rounded-[8px] bg-accent px-4 text-[13px] font-medium text-accent-foreground"
        >
          Try again
        </Link>
      </div>
    </main>
  );
}
