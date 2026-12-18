'use client';

import { CheckCircle2, FolderKanban, MessageSquare, Ticket } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';

import { useSession } from '@/components/session-provider';
import { NewRequestDialog } from '@/components/portal/new-request-dialog';
import { PortalAsk } from '@/components/portal/portal-ask';
import { ItemRow } from '@/components/work/item-row';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { usePortalOverview } from '@/lib/queries';
import { formatShortDate } from '@/lib/format';

export default function PortalHomePage() {
  const { session } = useSession();
  const { data, isLoading } = usePortalOverview();
  const [raising, setRaising] = React.useState(false);

  React.useEffect(() => {
    if (new URLSearchParams(window.location.search).get('new') === '1') setRaising(true);
  }, []);

  const firstName = session?.user.name.split(' ')[0] ?? 'there';

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold tracking-[-0.02em]">Hello, {firstName}</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {data?.client.name ? `Work for ${data.client.name}` : 'Your work with the team'}
          </p>
        </div>
        <Button size="sm" onClick={() => setRaising(true)}>
          <MessageSquare className="size-3.5" aria-hidden />
          Ask for something
        </Button>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card
          label="Open requests"
          value={data?.counts.openTickets}
          detail={data && data.counts.awaitingYou > 0 ? `${data.counts.awaitingYou} need your answer` : 'Nothing waits on you'}
          icon={Ticket}
          loading={isLoading}
        />
        <Card
          label="Projects"
          value={data?.counts.projects}
          detail="In progress with us"
          icon={FolderKanban}
          loading={isLoading}
          href="/portal/projects"
        />
        <Card
          label="Deliverables done"
          value={data ? `${data.counts.deliverablesDone}/${data.counts.deliverablesTotal}` : undefined}
          detail="Across your projects"
          icon={CheckCircle2}
          loading={isLoading}
          href="/portal/projects"
        />
      </div>

      <PortalAsk />

      <section className="overflow-hidden rounded-[var(--radius)] border border-border bg-surface shadow-soft">
        <header className="flex items-center justify-between border-b border-border px-4 py-2.5">
          <h2 className="text-[13.5px] font-semibold">Recent work</h2>
          <Link href="/portal/requests" className="text-[12px] text-accent hover:underline">
            All requests
          </Link>
        </header>
        {isLoading ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : (data?.recent.length ?? 0) === 0 ? (
          <p className="px-4 py-8 text-center text-[12.5px] leading-5 text-muted-foreground">
            Nothing here yet. When you ask for something, it shows up here with its progress.
          </p>
        ) : (
          data?.recent.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              href={`/portal/requests/${item.id}`}
            />
          ))
        )}
      </section>

      <section className="rounded-[var(--radius)] border border-border bg-surface shadow-soft">
        <header className="flex items-center justify-between border-b border-border px-4 py-2.5">
          <h2 className="text-[13.5px] font-semibold">Your projects</h2>
          <Link href="/portal/projects" className="text-[12px] text-accent hover:underline">
            See all
          </Link>
        </header>
        <div className="divide-y divide-border/70">
          {isLoading ? (
            <div className="p-4">
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (data?.projects.length ?? 0) === 0 ? (
            <p className="px-4 py-6 text-center text-[12.5px] text-muted-foreground">
              No projects yet. Your team will add the first one.
            </p>
          ) : (
            data?.projects.map((project) => (
              <Link
                key={project.id}
                href="/portal/projects"
                className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-muted/60"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium">{project.name}</span>
                  <span className="block truncate text-[11.5px] text-muted-foreground">
                    {project.summary || 'No summary'}
                  </span>
                </span>
                {project.dueDate ? (
                  <span className="text-[11.5px] text-muted-foreground">
                    {formatShortDate(project.dueDate)}
                  </span>
                ) : null}
              </Link>
            ))
          )}
        </div>
      </section>

      {data?.brand.supportEmail ? (
        <p className="text-[12px] text-muted-foreground">
          Questions? Write to{' '}
          <a href={`mailto:${data.brand.supportEmail}`} className="text-accent hover:underline">
            {data.brand.supportEmail}
          </a>
          .
        </p>
      ) : null}

      <NewRequestDialog open={raising} onClose={() => setRaising(false)} />
    </div>
  );
}

function Card({
  label,
  value,
  detail,
  icon: Icon,
  loading,
  href,
}: {
  label: string;
  value?: number | string;
  detail: string;
  icon: typeof Ticket;
  loading: boolean;
  href?: string;
}) {
  const body = (
    <div className="rounded-[var(--radius)] border border-border bg-surface p-3.5 shadow-soft transition-colors hover:border-border-strong">
      <div className="flex items-center justify-between">
        <p className="text-[11.5px] text-muted-foreground">{label}</p>
        <Icon className="size-3.5 text-muted-foreground" aria-hidden />
      </div>
      {loading ? (
        <Skeleton className="mt-1.5 h-6 w-10" />
      ) : (
        <p className="tabular mt-0.5 text-[22px] font-semibold leading-7">{value ?? 0}</p>
      )}
      <p className="mt-0.5 text-[11.5px] text-muted-foreground">{detail}</p>
    </div>
  );

  return href ? <Link href={href}>{body}</Link> : body;
}
