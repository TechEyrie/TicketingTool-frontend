'use client';

import { MessageSquare, Ticket } from 'lucide-react';
import * as React from 'react';

import { NewRequestDialog } from '@/components/portal/new-request-dialog';
import { ItemRow } from '@/components/work/item-row';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs } from '@/components/ui/tabs';
import { useItems } from '@/lib/queries';

export default function PortalRequestsPage() {
  const [raising, setRaising] = React.useState(false);
  const [show, setShow] = React.useState<'open' | 'all'>('open');

  React.useEffect(() => {
    if (new URLSearchParams(window.location.search).get('new') === '1') setRaising(true);
  }, []);

  const query = useItems({
    type: 'ticket',
    status: show === 'open' ? ['open', 'in_progress', 'waiting_client'] : undefined,
    sort: 'recent',
  });

  const items = query.data?.items ?? [];

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold tracking-[-0.02em]">Your requests</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Everything you have asked for, and where it stands.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Tabs
            value={show}
            onChange={setShow}
            options={[
              { value: 'open', label: 'Open' },
              { value: 'all', label: 'All' },
            ]}
          />
          <Button size="sm" onClick={() => setRaising(true)}>
            <MessageSquare className="size-3.5" aria-hidden />
            New request
          </Button>
        </div>
      </header>

      {query.isLoading ? (
        <div className="space-y-2 rounded-[var(--radius)] border border-border bg-surface p-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title={show === 'open' ? 'Nothing open' : 'No requests yet'}
          description="Ask for a change or report a problem. You can follow it here until it is done."
          action={
            <Button size="sm" onClick={() => setRaising(true)}>
              Send a request
            </Button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-[var(--radius)] border border-border bg-surface shadow-soft">
          {items.map((item) => (
            <ItemRow key={item.id} item={item} href={`/portal/requests/${item.id}`} />
          ))}
        </div>
      )}

      <NewRequestDialog open={raising} onClose={() => setRaising(false)} />
    </div>
  );
}
