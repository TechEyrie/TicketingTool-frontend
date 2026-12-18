'use client';

import { AlertTriangle, CheckCircle2, Clock, Download, ListChecks } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';

import { BriefMeCard } from '@/components/reports/brief-me';
import { CommandCenter } from '@/components/reports/command-center';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/toast';
import { PriorityPill, StatusPill } from '@/components/work/pills';
import { useReport } from '@/lib/queries';
import { ApiError, downloadCsv } from '@/lib/api';
import { dueLabel, formatMinutes, statusMeta } from '@/lib/format';

export default function ReportsPage() {
  const toast = useToast();
  const [days, setDays] = React.useState<'7' | '30' | '90'>('30');
  const [exporting, setExporting] = React.useState<'overdue' | 'time' | null>(null);
  const { data, isLoading } = useReport(Number(days));

  async function exportCsv(kind: 'overdue' | 'time') {
    setExporting(kind);
    try {
      if (kind === 'overdue') await downloadCsv('/api/export/items.csv', { overdue: 'true' });
      else await downloadCsv('/api/export/time.csv', { days: Number(days) });
      toast.success('Export ready. Check your downloads.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'The export did not start. Try again.');
    } finally {
      setExporting(null);
    }
  }

  const openTasks = data
    ? Object.entries(data.byStatus.task ?? {})
        .filter(([status]) => status !== 'done')
        .reduce((total, [, count]) => total + count, 0)
    : 0;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold tracking-[-0.02em]">Reports</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Where the work is, who is carrying it, and what is late.
          </p>
        </div>
        <Tabs
          value={days}
          onChange={setDays}
          options={[
            { value: '7', label: '7 days' },
            { value: '30', label: '30 days' },
            { value: '90', label: '90 days' },
          ]}
        />
      </header>

      <CommandCenter days={Number(days)} />

      <BriefMeCard />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Finished in range" value={data?.totals.completedInRange} icon={CheckCircle2} loading={isLoading} />
        <Metric label="New in range" value={data?.totals.createdInRange} icon={ListChecks} loading={isLoading} />
        <Metric label="Still open" value={data?.totals.openItems} icon={Clock} loading={isLoading} />
        <Metric
          label="Overdue"
          value={data?.overdueCount}
          icon={AlertTriangle}
          tone={data && data.overdueCount > 0 ? 'danger' : 'neutral'}
          loading={isLoading}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Who is carrying what</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-8 w-full" />
                ))}
              </div>
            ) : (data?.workload.length ?? 0) === 0 ? (
              <p className="py-6 text-center text-[12.5px] text-muted-foreground">
                No work to show yet.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {data?.workload.map((row) => {
                  const max = Math.max(...(data.workload.map((entry) => entry.open) ?? [1]), 1);
                  return (
                    <li key={row.userId ?? 'none'} className="flex items-center gap-2.5">
                      {row.userId ? (
                        <Avatar name={row.name} src={row.avatarUrl} size="sm" />
                      ) : (
                        <span className="flex size-6 items-center justify-center rounded-full border border-dashed border-border-strong text-[10px] text-muted-foreground">
                          ?
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2 text-[12.5px]">
                          <span className="truncate">{row.name}</span>
                          <span className="tabular text-muted-foreground">
                            {row.open} open
                            {row.minutes > 0 ? ` · ${formatMinutes(row.minutes)}` : ''}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-sunken">
                          <div
                            className="h-full rounded-full bg-accent/70"
                            style={{ width: `${Math.round((row.open / max) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Work by client</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : (data?.byClient.length ?? 0) === 0 ? (
              <p className="py-6 text-center text-[12.5px] text-muted-foreground">No clients yet.</p>
            ) : (
              <ul className="space-y-2">
                {data?.byClient.slice(0, 8).map((row) => (
                  <li key={row.clientId ?? 'none'} className="flex items-center justify-between text-[12.5px]">
                    <span className="truncate">
                      {row.clientId ? (
                        <Link href={`/clients/${row.clientId}`} className="hover:text-accent hover:underline">
                          {row.name}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">{row.name}</span>
                      )}
                    </span>
                    <span className="tabular ml-2 shrink-0 text-muted-foreground">
                      {row.open} open / {row.total}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {(['task', 'ticket'] as const).map((type) => {
              const counts = data?.byStatus[type] ?? {};
              const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
              if (total === 0) return null;
              return (
                <div key={type}>
                  <p className="mb-1.5 text-[11.5px] font-medium uppercase tracking-wide text-muted-foreground">
                    {type === 'task' ? 'Tasks' : 'Tickets'}
                    <span className="ml-1 tabular normal-case tracking-normal">{total}</span>
                  </p>
                  <div className="flex h-2 overflow-hidden rounded-full bg-surface-sunken">
                    {Object.entries(counts).map(([status, count]) => (
                      <span
                        key={status}
                        className={
                          status === 'done' || status === 'resolved'
                            ? 'bg-success/70'
                            : status === 'closed'
                              ? 'bg-border-strong'
                              : status === 'review' || status === 'waiting_client'
                                ? 'bg-warning/70'
                                : status === 'in_progress'
                                  ? 'bg-accent/70'
                                  : 'bg-info/60'
                        }
                        style={{ width: `${(count / total) * 100}%` }}
                        title={`${statusMeta(status).label}: ${count}`}
                      />
                    ))}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                    {Object.entries(counts).map(([status, count]) => (
                      <span key={status} className="text-[11.5px] text-muted-foreground">
                        {statusMeta(status).label} <span className="tabular">{count}</span>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
            {openTasks === 0 && (data?.totals.openItems ?? 0) === 0 ? (
              <p className="text-[12.5px] text-muted-foreground">Nothing open. Good place to be.</p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Overdue</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-20 w-full" />
            ) : (data?.overdue.length ?? 0) === 0 ? (
              <p className="py-6 text-center text-[12.5px] text-muted-foreground">
                Nothing is late. Keep it that way.
              </p>
            ) : (
              <ul className="divide-y divide-border/70">
                {data?.overdue.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/${item.type === 'ticket' ? 'tickets' : 'tasks'}/${item.id}`}
                      className="-mx-2 flex items-center gap-2 rounded-[6px] px-2 py-1.5 transition-colors hover:bg-surface-muted/60"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px]">{item.title}</span>
                        <span className="block text-[11px] text-danger">{dueLabel(item.dueDate).text}</span>
                      </span>
                      <PriorityPill priority={item.priority} withLabel={false} />
                      <StatusPill status={item.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {(data?.overdueCount ?? 0) > (data?.overdue.length ?? 0) ? (
              <p className="pt-2 text-[11.5px] text-muted-foreground">
                Showing the 10 most overdue of {data?.overdueCount}.
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {data ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border bg-surface px-3.5 py-2.5">
          <p className="text-[12px] text-muted-foreground">
            {data.totals.people} people · {data.rangeDays} day range
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              className="h-7"
              loading={exporting === 'overdue'}
              onClick={() => void exportCsv('overdue')}
            >
              {exporting === 'overdue' ? null : <Download className="size-3.5" aria-hidden />}
              Overdue CSV
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="h-7"
              loading={exporting === 'time'}
              onClick={() => void exportCsv('time')}
            >
              {exporting === 'time' ? null : <Download className="size-3.5" aria-hidden />}
              Time CSV
            </Button>
            <Button size="sm" variant="ghost" className="h-7" onClick={() => window.print()}>
              Print
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
  tone = 'neutral',
  loading,
}: {
  label: string;
  value?: number;
  icon: typeof CheckCircle2;
  tone?: 'neutral' | 'danger';
  loading?: boolean;
}) {
  return (
    <div className="rounded-[var(--radius)] border border-border bg-surface p-3.5 shadow-soft">
      <div className="flex items-center justify-between">
        <p className="text-[11.5px] text-muted-foreground">{label}</p>
        <Icon
          className={tone === 'danger' ? 'size-3.5 text-danger' : 'size-3.5 text-muted-foreground'}
          aria-hidden
        />
      </div>
      {loading ? (
        <Skeleton className="mt-1.5 h-6 w-10" />
      ) : (
        <p
          className={
            tone === 'danger'
              ? 'tabular mt-0.5 text-[22px] font-semibold leading-7 text-danger'
              : 'tabular mt-0.5 text-[22px] font-semibold leading-7'
          }
        >
          {value ?? 0}
        </p>
      )}
    </div>
  );
}
