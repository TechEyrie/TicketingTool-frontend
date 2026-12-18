'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CalendarRange, Clock, Plus, Timer } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';
import { formatMinutes, formatShortDate } from '@/lib/format';
import { usePeople } from '@/lib/queries';
import type { MyWeekResponse, TimeInsightsResponse } from '@/lib/types';

/** Untracked work, odd days and running timers for one week. */
export function TimeInsightsCard({ week }: { week: string }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [logging, setLogging] = React.useState<string | null>(null);
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['time-insights', week],
    queryFn: () => apiFetch<TimeInsightsResponse>('/api/time/insights', { query: { week } }),
  });

  async function log(itemId: string, minutes: number) {
    setLogging(itemId);
    try {
      await apiFetch('/api/time/untracked-log', { method: 'POST', body: { itemId, minutes } });
      await Promise.all([
        refetch(),
        queryClient.invalidateQueries({ queryKey: ['timesheets'] }),
        queryClient.invalidateQueries({ queryKey: ['item'] }),
      ]);
      toast.success(`${minutes} min logged as a draft.`);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not log that time.');
    } finally {
      setLogging(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Timer className="size-3.5 text-accent" aria-hidden />
          Time insights
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading || !data ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <>
            {data.running.length > 0 ? (
              <div className="rounded-[8px] border border-accent/30 bg-accent-soft/40 p-2.5">
                <p className="text-[12px] font-medium">Timers running now</p>
                {data.running.map((row) => (
                  <p key={row.entryId} className="mt-0.5 text-[12px] text-muted-foreground">
                    {row.reference} {row.title} · {formatMinutes(row.minutes)} running
                  </p>
                ))}
              </div>
            ) : null}

            <div>
              <p className="text-[12px] font-medium">Work with no time logged</p>
              {data.untracked.length === 0 ? (
                <p className="mt-1 text-[12px] text-muted-foreground">Nothing missing. Every active item has time.</p>
              ) : (
                <ul className="mt-1.5 space-y-1.5">
                  {data.untracked.slice(0, 8).map((item) => (
                    <li key={item.id} className="flex items-center gap-2 rounded-[8px] border border-border bg-surface-muted/30 px-2.5 py-1.5">
                      <span className="min-w-0 flex-1">
                        <Link
                          href={`/${item.type === 'ticket' ? 'tickets' : 'tasks'}/${item.id}`}
                          className="block truncate text-[12.5px] hover:text-accent hover:underline"
                        >
                          <span className="mr-1.5 font-mono text-[11px] text-muted-foreground">{item.reference}</span>
                          {item.title}
                        </Link>
                        <span className="block text-[11px] text-muted-foreground">
                          {item.status.replace(/_/g, ' ')}
                          {item.dueDate ? ` · due ${formatShortDate(item.dueDate)}` : ''}
                        </span>
                      </span>
                      <Button
                        size="sm"
                        variant="secondary"
                        className="h-7 shrink-0"
                        loading={logging === item.id}
                        onClick={() => void log(item.id, item.suggestedMinutes)}
                      >
                        <Plus className="size-3" aria-hidden />
                        Log {formatMinutes(item.suggestedMinutes)}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {data.flags.length > 0 ? (
              <div>
                <p className="flex items-center gap-1.5 text-[12px] font-medium">
                  <AlertTriangle className="size-3.5 text-warning" aria-hidden />
                  Flags for this week
                </p>
                <ul className="mt-1 space-y-1">
                  {data.flags.map((flag, index) => (
                    <li key={index} className="text-[12px] leading-5 text-muted-foreground">
                      {flag.message}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-[12px] text-muted-foreground">No odd days in this week.</p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

/** Day-by-day plan for one person over the next 7 days. */
export function PlanWeekCard({ week }: { week: string }) {
  const { data: peopleData } = usePeople();
  const [personId, setPersonId] = React.useState('');
  const { data, isLoading } = useQuery({
    queryKey: ['my-week', personId || 'me', week],
    queryFn: () => apiFetch<MyWeekResponse>('/api/planning/my-week', { query: { userId: personId || undefined } }),
  });
  const today = new Date().toISOString().slice(0, 10);

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-2">
        <CardTitle className="flex items-center gap-2">
          <CalendarRange className="size-3.5 text-accent" aria-hidden />
          Plan my week
        </CardTitle>
        <Select
          value={personId}
          onChange={(event) => setPersonId(event.target.value)}
          className="h-7 w-40 text-[11.5px]"
          aria-label="Person for the week plan"
        >
          <option value="">Me</option>
          {(peopleData?.people ?? []).map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </Select>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading || !data ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <>
            <p className="flex flex-wrap items-center gap-x-3 text-[12px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <Clock className="size-3.5" aria-hidden />
                {formatMinutes(data.totalMinutes)} planned
              </span>
              <span>of {formatMinutes(data.capacityMinutes)} capacity</span>
            </p>
            <ul className="space-y-2">
              {data.days.map((day) => (
                <li key={day.date} className="rounded-[8px] border border-border px-2.5 py-2">
                  <p className="flex items-center justify-between text-[12px]">
                    <span className={day.date === today ? 'font-medium text-accent' : 'font-medium'}>
                      {day.date === today ? 'Today' : formatShortDate(day.date)}
                    </span>
                    <span className="tabular text-muted-foreground">{day.minutes > 0 ? formatMinutes(day.minutes) : 'Free'}</span>
                  </p>
                  {day.items.length > 0 ? (
                    <ul className="mt-1 space-y-0.5">
                      {day.items.slice(0, 5).map((item) => (
                        <li key={item.id} className="truncate text-[12px] text-foreground-soft">
                          <Link href={`/${item.type === 'ticket' ? 'tickets' : 'tasks'}/${item.id}`} className="hover:text-accent hover:underline">
                            <span className="mr-1.5 font-mono text-[10.5px] text-muted-foreground">{item.reference}</span>
                            {item.title}
                          </Link>
                          <span className="ml-1.5 text-[11px] text-muted-foreground">{item.priority}</span>
                        </li>
                      ))}
                      {day.items.length > 5 ? <li className="text-[11px] text-muted-foreground">And {day.items.length - 5} more.</li> : null}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
            {data.overdue.length > 0 ? (
              <div>
                <p className="text-[12px] font-medium text-danger">Overdue ({data.overdue.length})</p>
                <ul className="mt-1 space-y-0.5">
                  {data.overdue.slice(0, 5).map((item) => (
                    <li key={item.id} className="truncate text-[12px] text-foreground-soft">
                      <Link href={`/${item.type === 'ticket' ? 'tickets' : 'tasks'}/${item.id}`} className="hover:text-accent hover:underline">
                        <span className="mr-1.5 font-mono text-[10.5px] text-muted-foreground">{item.reference}</span>
                        {item.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {data.unscheduled.length > 0 ? (
              <p className="text-[11.5px] text-muted-foreground">
                {data.unscheduled.length} open item{data.unscheduled.length === 1 ? '' : 's'} with no due date.
              </p>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
