'use client';

import { Activity, Clock, Gauge, Sparkles, Timer, TrendingUp } from 'lucide-react';
import * as React from 'react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatMinutes } from '@/lib/format';
import { useAnalytics } from '@/lib/queries';
import { cn } from '@/lib/utils';

function pct(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** The command center: this week, throughput, backlog age, SLA and utilization. */
export function CommandCenter({ days }: { days: number }) {
  const { data, isLoading } = useAnalytics(days);

  if (isLoading || !data) {
    return <Skeleton className="h-72 w-full" />;
  }

  const maxBucket = Math.max(
    1,
    ...data.throughput.buckets.map((bucket) => Math.max(bucket.created, bucket.closed)),
  );
  const maxAge = Math.max(1, ...data.backlogAge.map((row) => row.count));
  const { thisWeek, sla, cycleTime, time } = data;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="size-3.5 text-accent" aria-hidden />
            This week
          </CardTitle>
          <span className="text-[11.5px] text-muted-foreground">
            {data.lastDigestAt ? `Last digest ${new Date(data.lastDigestAt).toLocaleDateString()}` : 'Weekly digest goes out in the app'}
          </span>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            <WeekStat label="New" value={thisWeek.created} />
            <WeekStat label="Finished" value={thisWeek.closed} />
            <WeekStat label="Overdue" value={thisWeek.overdue} tone={thisWeek.overdue > 0 ? 'danger' : 'neutral'} />
            <WeekStat label="Logged" value={formatMinutes(thisWeek.minutes)} />
            <WeekStat label="Billable" value={formatMinutes(thisWeek.billableMinutes)} />
            <WeekStat label="Open items" value={thisWeek.openItems} />
            <WeekStat
              label="Waiting on you"
              value={thisWeek.pendingApprovals + thisWeek.pendingTimesheets}
              tone={thisWeek.pendingApprovals + thisWeek.pendingTimesheets > 0 ? 'warning' : 'neutral'}
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="size-3.5 text-muted-foreground" aria-hidden />
              Throughput
            </CardTitle>
            <p className="mt-1 text-[11.5px] text-muted-foreground">
              New vs finished items per {data.throughput.bucketDays === 1 ? 'day' : `${data.throughput.bucketDays} days`}.
            </p>
          </CardHeader>
          <CardContent>
            <div className="flex h-40 items-end gap-1">
              {data.throughput.buckets.map((bucket, index) => (
                <div key={index} className="flex h-full flex-1 flex-col items-center justify-end gap-0.5">
                  <div className="flex h-full w-full items-end justify-center gap-0.5">
                    <div
                      className="w-1/2 max-w-3 rounded-t bg-accent/70"
                      style={{ height: `${Math.max(2, (bucket.created / maxBucket) * 100)}%` }}
                      title={`${bucket.label}: ${bucket.created} new`}
                    />
                    <div
                      className="w-1/2 max-w-3 rounded-t bg-success/70"
                      style={{ height: `${Math.max(2, (bucket.closed / maxBucket) * 100)}%` }}
                      title={`${bucket.label}: ${bucket.closed} finished`}
                    />
                  </div>
                  {data.throughput.buckets.length <= 16 || index % Math.ceil(data.throughput.buckets.length / 8) === 0 ? (
                    <span className="truncate text-[9.5px] text-muted-foreground">{bucket.label}</span>
                  ) : null}
                </div>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-4 text-[11.5px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-accent/70" /> New
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-success/70" /> Finished
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="size-3.5 text-muted-foreground" aria-hidden />
              Backlog age
            </CardTitle>
            <p className="mt-1 text-[11.5px] text-muted-foreground">How long open items have been waiting.</p>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.backlogAge.map((row) => (
              <div key={row.label} className="flex items-center gap-2 text-[12px]">
                <span className="w-20 shrink-0 text-muted-foreground">{row.label}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-sunken">
                  <div
                    className="h-full rounded-full bg-warning/70"
                    style={{ width: `${Math.round((row.count / maxAge) * 100)}%` }}
                  />
                </div>
                <span className="tabular w-8 shrink-0 text-right font-medium">{row.count}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="size-3.5 text-muted-foreground" aria-hidden />
              SLA and cycle time
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-[12.5px]">
            <div className="grid grid-cols-3 gap-2 text-center">
              <MiniStat
                label="SLA compliance"
                value={sla.compliancePct === null ? '—' : `${sla.compliancePct}%`}
                tone={sla.compliancePct !== null && sla.compliancePct < 80 ? 'danger' : 'neutral'}
              />
              <MiniStat
                label="Avg response"
                value={sla.avgResponseMins === null ? '—' : formatMinutes(sla.avgResponseMins)}
              />
              <MiniStat
                label="Avg resolve"
                value={sla.avgResolveMins === null ? '—' : formatMinutes(sla.avgResolveMins)}
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-[8px] border border-border bg-surface-muted/30 px-3 py-2">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">First response</p>
                <p className="mt-1 text-[12px]">
                  <span className="text-success">{sla.response.met} met</span> ·{' '}
                  <span className="text-danger">{sla.response.breached} breached</span> ·{' '}
                  <span className="text-muted-foreground">{sla.response.pending} open</span>
                </p>
              </div>
              <div className="rounded-[8px] border border-border bg-surface-muted/30 px-3 py-2">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Resolve</p>
                <p className="mt-1 text-[12px]">
                  <span className="text-success">{sla.resolve.met} met</span> ·{' '}
                  <span className="text-danger">{sla.resolve.breached} breached</span> ·{' '}
                  <span className="text-muted-foreground">{sla.resolve.pending} open</span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-muted-foreground">
              <span>
                Cycle time tasks:{' '}
                <span className="font-medium text-foreground">{cycleTime.taskDays === null ? '—' : `${cycleTime.taskDays} d`}</span>
              </span>
              <span>
                tickets:{' '}
                <span className="font-medium text-foreground">{cycleTime.ticketDays === null ? '—' : `${cycleTime.ticketDays} d`}</span>
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Gauge className="size-3.5 text-muted-foreground" aria-hidden />
              Utilization and billable time
            </CardTitle>
            <p className="mt-1 text-[11.5px] text-muted-foreground">
              Logged time against weekly capacity over {data.rangeDays} days.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <MiniStat label="Logged" value={formatMinutes(time.totalMinutes)} />
              <MiniStat label="Billable" value={formatMinutes(time.billableMinutes)} />
              <MiniStat
                label={`Value (${time.currency})`}
                value={
                  time.billableValue === null
                    ? 'Set rate'
                    : `${time.currency} ${time.billableValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}`
                }
                tone={time.billableValue !== null ? 'accent' : 'neutral'}
              />
            </div>
            <div className="flex h-2 overflow-hidden rounded-full bg-surface-sunken">
              {time.totalMinutes > 0 ? (
                <span
                  className="bg-accent/70"
                  style={{ width: `${(time.billableMinutes / time.totalMinutes) * 100}%` }}
                  title={`Billable ${formatMinutes(time.billableMinutes)}`}
                />
              ) : null}
              <span className="flex-1 bg-border-strong/60" title="Non-billable" />
            </div>
            {time.utilization.length === 0 ? (
              <p className="text-[12px] text-muted-foreground">No team time in this range yet.</p>
            ) : (
              <ul className="space-y-2">
                {time.utilization.slice(0, 8).map((row) => (
                  <li key={row.userId} className="flex items-center gap-2 text-[12px]">
                    <span className="w-28 shrink-0 truncate">{row.name}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-sunken">
                      <div
                        className={cn(
                          'h-full rounded-full',
                          row.utilization > 1 ? 'bg-danger/70' : row.utilization > 0.85 ? 'bg-warning/70' : 'bg-success/70',
                        )}
                        style={{ width: `${Math.min(100, Math.round(row.utilization * 100))}%` }}
                      />
                    </div>
                    <span className="tabular w-20 shrink-0 text-right text-muted-foreground">
                      {pct(row.utilization)} · {formatMinutes(row.minutes)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Timer className="size-3.5 text-muted-foreground" aria-hidden />
            Client breakdown
          </CardTitle>
        </CardHeader>
        <CardContent>
          {data.clients.length === 0 ? (
            <p className="py-4 text-center text-[12.5px] text-muted-foreground">No client work in this range.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-[12px]">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                    <th className="py-1.5 pr-3 font-medium">Client</th>
                    <th className="px-2 py-1.5 text-right font-medium">Open</th>
                    <th className="px-2 py-1.5 text-right font-medium">New</th>
                    <th className="px-2 py-1.5 text-right font-medium">Finished</th>
                  </tr>
                </thead>
                <tbody>
                  {data.clients.map((row) => (
                    <tr key={row.clientId ?? 'none'} className="border-t border-border/70">
                      <td className="py-1.5 pr-3">{row.name}</td>
                      <td className="tabular px-2 py-1.5 text-right">{row.open}</td>
                      <td className="tabular px-2 py-1.5 text-right">{row.created}</td>
                      <td className="tabular px-2 py-1.5 text-right">{row.closed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function WeekStat({
  label,
  value,
  tone = 'neutral',
}: {
  label: string;
  value: string | number;
  tone?: 'neutral' | 'danger' | 'warning';
}) {
  return (
    <div className="rounded-[8px] border border-border bg-surface-muted/30 px-2.5 py-2">
      <p className="text-[10.5px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p
        className={cn(
          'tabular mt-0.5 text-[16px] font-semibold',
          tone === 'danger' && 'text-danger',
          tone === 'warning' && 'text-warning',
        )}
      >
        {value}
      </p>
    </div>
  );
}

function MiniStat({
  label,
  value,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  tone?: 'neutral' | 'danger' | 'accent';
}) {
  return (
    <div className="rounded-[8px] border border-border bg-surface-muted/30 px-2 py-2">
      <p className="text-[10.5px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p
        className={cn(
          'tabular mt-0.5 text-[15px] font-semibold',
          tone === 'danger' && 'text-danger',
          tone === 'accent' && 'text-accent',
        )}
      >
        {value}
      </p>
    </div>
  );
}
