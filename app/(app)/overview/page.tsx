'use client';

import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  FolderKanban,
  ListChecks,
  Sparkles,
  Ticket,
  UserRoundX,
} from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';

import { AgentApprovals } from '@/components/overview/agent-approvals';
import { AtRiskClients } from '@/components/overview/at-risk-clients';
import { MyDay } from '@/components/overview/my-day';
import { WhatsNew } from '@/components/overview/whats-new';
import { useSession } from '@/components/session-provider';
import { ItemRow } from '@/components/work/item-row';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip } from '@/components/ui/tooltip';
import { StatusPill } from '@/components/work/pills';
import { askAssistant } from '@/lib/assistant-events';
import { useActivity, useItems, useProjects, useWorkspaceOverview } from '@/lib/queries';
import { formatShortDate, statusMeta } from '@/lib/format';
import { timeAgo } from '@/lib/utils';

export default function OverviewPage() {
  const { session, workspace } = useSession();
  const { data: overview, isLoading } = useWorkspaceOverview();
  const { data: mine } = useItems({ assigneeId: 'me', status: ['todo', 'in_progress', 'review', 'open'] });
  const { data: projects } = useProjects();
  const { data: activity } = useActivity(8);
  // Real totals: the overdue list stops at the first 100 rows, the total does not.
  const { data: overdueData, isLoading: overdueLoading } = useItems({ overdue: true, sort: 'due' });
  const { data: dueSoonData, isLoading: dueSoonLoading } = useItems({ dueWithin: 7, sort: 'due' });

  const now = Date.now();
  const overdueTotal = overdueData?.total ?? 0;
  const upcoming = (dueSoonData?.items ?? []).filter(
    (item) => item.dueDate && new Date(item.dueDate).getTime() >= now,
  );
  const attention = [...(overdueData?.items ?? []).slice(0, 4), ...upcoming.slice(0, 4)].slice(0, 6);
  const attentionLoading = overdueLoading || dueSoonLoading;

  const firstName = session?.user.name.split(' ')[0] ?? 'there';
  const today = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold tracking-[-0.02em]">Good day, {firstName}</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {today} · {workspace?.name ?? 'your workspace'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Tooltip label="Opens the assistant and asks what changed in this workspace since yesterday. It reads items, comments and time." side="bottom">
            <button
              type="button"
              onClick={() => askAssistant('What changed since yesterday?')}
              className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-accent/40 bg-accent-soft px-2.5 text-[12px] font-medium text-accent transition-colors hover:border-accent/70"
            >
              <Sparkles className="size-3.5" aria-hidden />
              What changed since yesterday?
            </button>
          </Tooltip>
          <Link
            href="/reports"
            className="inline-flex items-center gap-1 text-[12.5px] font-medium text-accent hover:underline"
          >
            Open reports
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </header>

      <WhatsNew />

      <AgentApprovals />

      <MyDay />

      <AtRiskClients />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Open tasks"
          value={overview?.tasks.open}
          icon={ListChecks}
          href="/tasks"
          loading={isLoading}
        />
        <Stat
          label="Open tickets"
          value={overview?.tickets.open}
          icon={Ticket}
          href="/tickets"
          loading={isLoading}
        />
        <Stat
          label="Due in 3 days"
          value={overview?.dueSoon}
          icon={CalendarClock}
          tone="warning"
          loading={isLoading}
        />
        <Stat
          label="Overdue"
          value={overview?.overdue}
          icon={AlertTriangle}
          tone={overview && overview.overdue > 0 ? 'danger' : 'neutral'}
          loading={isLoading}
        />
      </div>

      <section className="overflow-hidden rounded-[var(--radius)] border border-border bg-surface shadow-soft">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
          <h2 className="text-[13.5px] font-semibold">Needs attention</h2>
          <div className="flex items-center gap-3">
            {overdueTotal > 0 ? (
              <Link href="/tasks?overdue=1" className="text-[12px] font-medium text-danger hover:underline">
                {overdueTotal} overdue
              </Link>
            ) : null}
            <Link href="/reports" className="text-[12px] text-accent hover:underline">
              Open reports
            </Link>
          </div>
        </header>

        {attentionLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 2 }).map((_, index) => (
              <Skeleton key={index} className="h-9 w-full" />
            ))}
          </div>
        ) : attention.length === 0 ? (
          <p className="px-4 py-5 text-[12.5px] leading-5 text-muted-foreground">
            Nothing is late or due in the next 7 days. Good place to be.
          </p>
        ) : (
          <div>
            <p className="border-b border-border/70 px-4 py-2 text-[12px] text-muted-foreground">
              {overdueTotal === 0
                ? 'Nothing is late.'
                : `${overdueTotal} item${overdueTotal === 1 ? ' is' : 's are'} overdue.`}{' '}
              {upcoming.length > 0
                ? `${upcoming.length} due in the next 7 days.`
                : 'Nothing else is due in the next 7 days.'}
            </p>
            {attention.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                href={`/${item.type === 'ticket' ? 'tickets' : 'tasks'}/${item.id}`}
              />
            ))}
            {overdueTotal > attention.filter((item) => new Date(item.dueDate ?? 0).getTime() < now).length ? (
              <div className="border-t border-border/70 px-4 py-2 text-[12px]">
                <Link href="/tasks?overdue=1" className="font-medium text-accent hover:underline">
                  See all overdue work
                </Link>
              </div>
            ) : null}
          </div>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <section className="overflow-hidden rounded-[var(--radius)] border border-border bg-surface shadow-soft">
          <header className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <h2 className="text-[13.5px] font-semibold">Your work</h2>
            <Link href="/tasks?assignee=me" className="text-[12px] text-accent hover:underline">
              See all
            </Link>
          </header>

          {!mine ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-9 w-full" />
              ))}
            </div>
          ) : mine.items.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={ListChecks}
                title="Nothing is assigned to you"
                description="When a task or ticket is yours, it appears here. Open the board to take something on."
                className="border-0 bg-transparent py-8"
                action={
                  <Link
                    href="/tasks"
                    className="text-[12.5px] font-medium text-accent hover:underline"
                  >
                    Go to tasks
                  </Link>
                }
              />
            </div>
          ) : (
            <div>
              {mine.items.slice(0, 6).map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  href={`/${item.type === 'ticket' ? 'tickets' : 'tasks'}/${item.id}`}
                />
              ))}
            </div>
          )}
        </section>

        <section className="rounded-[var(--radius)] border border-border bg-surface shadow-soft">
          <header className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <h2 className="text-[13.5px] font-semibold">Recent activity</h2>
          </header>
          <div className="px-4 py-3">
            {!activity ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-4 w-full" />
                ))}
              </div>
            ) : activity.activity.length === 0 ? (
              <p className="py-6 text-center text-[12.5px] leading-5 text-muted-foreground">
                Nothing has happened yet. Add a client and a project to start.
              </p>
            ) : (
              <ol className="space-y-3">
                {activity.activity.map((row) => (
                  <li key={row.id} className="flex gap-2.5">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent/60" aria-hidden />
                    <p className="min-w-0 flex-1 text-[12.5px] leading-5 text-muted-foreground">
                      <span className="text-foreground-soft">{row.actorName}</span> {row.verb}
                      <span className="block truncate text-[11.5px]">{row.entityLabel}</span>
                      <span className="text-[11px]">{timeAgo(row.createdAt)}</span>
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>
      </div>

      <section className="rounded-[var(--radius)] border border-border bg-surface shadow-soft">
        <header className="flex items-center justify-between border-b border-border px-4 py-2.5">
          <h2 className="text-[13.5px] font-semibold">Projects</h2>
          <Link href="/projects" className="text-[12px] text-accent hover:underline">
            All projects
          </Link>
        </header>

        {!projects ? (
          <div className="grid gap-3 p-4 sm:grid-cols-2">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : projects.projects.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={FolderKanban}
              title="No projects yet"
              description="A project holds the deliverables, the tasks and the client. Create one to start."
              className="border-0 bg-transparent py-8"
              action={
                <Link href="/projects" className="text-[12.5px] font-medium text-accent hover:underline">
                  Create the first project
                </Link>
              }
            />
          </div>
        ) : (
          <ul className="divide-y divide-border/70">
            {projects.projects.slice(0, 5).map((project) => (
              <li key={project.id}>
                <Link
                  href={`/projects/${project.id}`}
                  className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-muted/60"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{project.name}</span>
                    <span className="block truncate text-[11.5px] text-muted-foreground">
                      {project.client?.name ?? 'No client'} · {project.openCount ?? 0} open ·{' '}
                      {project.deliverableDone ?? 0}/{project.deliverableCount ?? 0} deliverables done
                    </span>
                  </span>
                  {project.dueDate ? (
                    <span className="hidden text-[11.5px] text-muted-foreground sm:block">
                      {formatShortDate(project.dueDate)}
                    </span>
                  ) : null}
                  <StatusPill status={project.status === 'done' ? 'done' : project.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {overview && overview.unassigned > 0 ? (
        <div className="flex items-start gap-2.5 rounded-[10px] border border-warning/25 bg-warning-soft px-3.5 py-2.5">
          <UserRoundX className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <p className="text-[12.5px] leading-5 text-warning">
            {overview.unassigned} open task{overview.unassigned === 1 ? ' has' : 's have'} nobody on
            them.{' '}
            <Link href="/tasks?unassigned=1" className="font-medium underline">
              Pick one up
            </Link>
            .
          </p>
        </div>
      ) : null}

      {overview ? (
        <p className="pb-2 text-[12px] text-muted-foreground">
          {overview.projects} project{overview.projects === 1 ? '' : 's'} ·{' '}
          {overview.clients} client{overview.clients === 1 ? '' : 's'} · {overview.people} people ·{' '}
          {statusMeta('in_progress').label} {overview.tasks.byStatus.in_progress ?? 0} tasks
        </p>
      ) : null}
    </div>
  );
}

function Stat({
  label,
  value,
  icon: Icon,
  href,
  tone = 'neutral',
  loading,
}: {
  label: string;
  value?: number;
  icon: typeof ListChecks;
  href?: string;
  tone?: 'neutral' | 'warning' | 'danger';
  loading?: boolean;
}) {
  const body = (
    <div className="flex items-start justify-between gap-2 rounded-[var(--radius)] border border-border bg-surface p-3.5 shadow-soft transition-colors hover:border-border-strong">
      <div>
        <p className="text-[11.5px] text-muted-foreground">{label}</p>
        {loading ? (
          <Skeleton className="mt-1.5 h-6 w-10" />
        ) : (
          <p
            className={
              tone === 'danger'
                ? 'tabular mt-0.5 text-[22px] font-semibold leading-7 text-danger'
                : tone === 'warning'
                  ? 'tabular mt-0.5 text-[22px] font-semibold leading-7 text-warning'
                  : 'tabular mt-0.5 text-[22px] font-semibold leading-7'
            }
          >
            {value ?? 0}
          </p>
        )}
      </div>
      <span
        className={
          tone === 'danger'
            ? 'flex size-7 items-center justify-center rounded-[7px] bg-danger-soft text-danger'
            : tone === 'warning'
              ? 'flex size-7 items-center justify-center rounded-[7px] bg-warning-soft text-warning'
              : 'flex size-7 items-center justify-center rounded-[7px] bg-surface-muted text-muted-foreground'
        }
      >
        <Icon className="size-3.5" aria-hidden />
      </span>
    </div>
  );

  return href ? (
    <Link href={href} className="block">
      {body}
    </Link>
  ) : (
    body
  );
}
