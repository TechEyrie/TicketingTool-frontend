'use client';

import { Building2, Plus, Search } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';

import { ClientDialog } from '@/components/clients/client-dialog';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useClients } from '@/lib/queries';
import { formatDate } from '@/lib/format';

export default function ClientsPage() {
  const [creating, setCreating] = React.useState(false);
  const [term, setTerm] = React.useState('');
  const { data, isLoading, isError, refetch } = useClients();

  const clients = React.useMemo(() => {
    const all = data?.clients ?? [];
    const query = term.trim().toLowerCase();
    return all
      .filter((client) => !client.archivedAt)
      .filter((client) =>
        query
          ? client.name.toLowerCase().includes(query) ||
            (client.contactName ?? '').toLowerCase().includes(query) ||
            (client.contactEmail ?? '').toLowerCase().includes(query)
          : true,
      );
  }, [data, term]);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold tracking-[-0.02em]">Clients</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            The companies you work for, and who to talk to.
          </p>
        </div>
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus className="size-3.5" aria-hidden />
          New client
        </Button>
      </header>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Search clients…"
          className="h-8 pl-8"
        />
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-32 w-full" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-[var(--radius)] border border-border bg-surface p-6 text-center">
          <p className="text-[13.5px] font-medium">We could not load your clients</p>
          <Button size="sm" variant="secondary" className="mt-3" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : clients.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={term ? 'No client matches that' : 'No clients yet'}
          description={
            term
              ? 'Try fewer letters, or add the client now.'
              : 'Add the first company you work for. Projects, tasks and tickets hang off a client.'
          }
          action={
            <Button size="sm" onClick={() => setCreating(true)}>
              Add a client
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {clients.map((client) => (
            <li key={client.id}>
              <Link
                href={`/clients/${client.id}`}
                className="flex h-full flex-col rounded-[var(--radius)] border border-border bg-surface p-4 shadow-soft transition-colors hover:border-border-strong"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold">{client.name}</p>
                    <p className="truncate text-[12px] text-muted-foreground">
                      {client.contactName ?? 'No contact yet'}
                    </p>
                  </div>
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-[8px] bg-surface-muted text-[11px] font-medium text-muted-foreground">
                    {client.name.slice(0, 2).toUpperCase()}
                  </span>
                </div>

                <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-3 text-center">
                  <div>
                    <dt className="text-[10.5px] uppercase tracking-wide text-muted-foreground">Projects</dt>
                    <dd className="tabular text-[14px] font-medium">{client.projectCount ?? 0}</dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] uppercase tracking-wide text-muted-foreground">Open</dt>
                    <dd className="tabular text-[14px] font-medium">{client.openItems ?? 0}</dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] uppercase tracking-wide text-muted-foreground">Portal</dt>
                    <dd className="tabular text-[14px] font-medium">{client.portalPeople ?? 0}</dd>
                  </div>
                </dl>

                {client.health ? (
                  <p className="mt-3 flex items-center gap-1.5 text-[11px]">
                    <span
                      className={
                        client.health.level === 'at_risk'
                          ? 'rounded-full bg-danger-soft px-1.5 py-0.5 font-medium text-danger'
                          : client.health.level === 'watch'
                            ? 'rounded-full bg-warning-soft px-1.5 py-0.5 font-medium text-warning'
                            : 'rounded-full bg-success-soft px-1.5 py-0.5 font-medium text-success'
                      }
                    >
                      Health {client.health.score}/100
                    </span>
                    <span className="truncate text-muted-foreground">
                      {client.health.level === 'healthy' ? 'On track' : client.health.reasons[client.health.reasons.length - 1]}
                    </span>
                  </p>
                ) : null}
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  Added {formatDate(client.createdAt)}
                  {client.contactEmail ? ` · ${client.contactEmail}` : ''}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <ClientDialog open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
