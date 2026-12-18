'use client';

import { useQueryClient } from '@tanstack/react-query';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';
import { formatMinutes, formatShortDate } from '@/lib/format';
import { invalidateWork, useCalendar, useCapacity } from '@/lib/queries';
import type { CapacityRow, Item, Project } from '@/lib/types';
import { cn } from '@/lib/utils';

type Tab = 'calendar' | 'timeline' | 'capacity';

const DAY_MS = 86_400_000;

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function startOfWeek(date: Date): Date {
  const copy = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = copy.getUTCDay();
  const diff = (day + 6) % 7; // Monday first
  copy.setUTCDate(copy.getUTCDate() - diff);
  return copy;
}

function dayKeyOf(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
}

export default function CalendarPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = React.useState<Tab>('calendar');
  const [monthAnchor, setMonthAnchor] = React.useState(() => {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  });

  const gridStart = React.useMemo(() => startOfWeek(monthAnchor), [monthAnchor]);
  const gridEnd = React.useMemo(() => new Date(gridStart.getTime() + 42 * DAY_MS - 1), [gridStart]);
  const from = isoDay(gridStart);
  const to = isoDay(gridEnd);

  const { data, isLoading } = useCalendar(from, to);
  const capacityFrom = isoDay(new Date());
  const capacityTo = isoDay(new Date(Date.now() + 27 * DAY_MS));
  const { data: capacity, isLoading: capacityLoading } = useCapacity(capacityFrom, capacityTo);

  const items = data?.items ?? [];
  const projects = data?.projects ?? [];

  async function moveItem(id: string, day: string) {
    try {
      await apiFetch(`/api/items/${id}`, { method: 'PATCH', body: { dueDate: day } });
      await invalidateWork(queryClient);
      void queryClient.invalidateQueries({ queryKey: ['calendar'] });
      toast.success(`Moved to ${day}.`);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not move it.');
    }
  }

  async function moveProject(id: string, day: string) {
    try {
      await apiFetch(`/api/projects/${id}`, { method: 'PATCH', body: { dueDate: day } });
      await queryClient.invalidateQueries({ queryKey: ['calendar'] });
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
      toast.success(`Project due date set to ${day}.`);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not move the project.');
    }
  }

  function handleDrop(event: React.DragEvent, day: string) {
    event.preventDefault();
    const payload = event.dataTransfer.getData('text/plain');
    if (payload.startsWith('item:')) void moveItem(payload.slice(5), day);
    else if (payload.startsWith('project:')) void moveProject(payload.slice(7), day);
  }

  const days = Array.from({ length: 42 }, (_, index) => new Date(gridStart.getTime() + index * DAY_MS));

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-[19px] font-semibold tracking-[-0.02em]">
            <CalendarDays className="size-4" aria-hidden />
            Calendar
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Due dates, project timelines and team capacity. Drag items or project bars to a new day.
          </p>
        </div>
        <Tabs
          value={tab}
          onChange={setTab}
          options={[
            { value: 'calendar', label: 'Calendar' },
            { value: 'timeline', label: 'Timeline' },
            { value: 'capacity', label: 'Capacity' },
          ]}
        />
      </header>

      {tab === 'capacity' ? (
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Capacity · next 4 weeks</CardTitle>
            <span className="text-[11.5px] text-muted-foreground">
              {capacity ? `${capacity.capacityHoursPerWeek} h per person per week` : ''}
            </span>
          </CardHeader>
          <CardContent>
            {capacityLoading || !capacity ? (
              <Skeleton className="h-48 w-full" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-[12px]">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                      <th className="py-2 pr-3 font-medium">Person</th>
                      {capacity.weeks.map((week) => (
                        <th key={week.start} className="px-2 py-2 font-medium">
                          {formatShortDate(week.start)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(capacity.weeks[0]?.rows ?? []).map((person) => (
                      <tr key={person.userId} className="border-t border-border/70">
                        <td className="py-2 pr-3 font-medium">{person.name}</td>
                        {capacity.weeks.map((week) => {
                          const row: CapacityRow | undefined = week.rows.find((entry) => entry.userId === person.userId);
                          const utilization = row?.utilization ?? 0;
                          const tone =
                            row?.capacityMinutes === 0
                              ? 'bg-surface-muted text-muted-foreground'
                              : utilization > 1
                                ? 'bg-danger-soft text-danger'
                                : utilization > 0.85
                                  ? 'bg-warning-soft text-warning'
                                  : utilization > 0
                                    ? 'bg-success-soft text-success'
                                    : 'bg-surface-muted/50 text-muted-foreground';
                          return (
                            <td key={week.start} className="px-1 py-1">
                              <div
                                className={cn('rounded-[6px] px-2 py-1.5 text-center', tone)}
                                title={
                                  row
                                    ? `${formatMinutes(row.minutes)} estimated of ${formatMinutes(row.capacityMinutes)} capacity${row.unestimated > 0 ? ` · ${row.unestimated} item(s) without an estimate` : ''}`
                                    : ''
                                }
                              >
                                <span className="tabular font-medium">
                                  {row && row.capacityMinutes > 0 ? `${Math.round(utilization * 100)}%` : row?.minutes ? formatMinutes(row.minutes) : '—'}
                                </span>
                                {row && row.unestimated > 0 ? (
                                  <span className="block text-[10px] opacity-80">{row.unestimated} no estimate</span>
                                ) : null}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-3 text-[11.5px] leading-4 text-muted-foreground">
                  Green is under 85% of weekly capacity, amber is near full, red is over capacity. Add estimates on items to make the numbers accurate.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                setMonthAnchor((current) => new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() - 1, 1)))
              }
            >
              <ChevronLeft className="size-3.5" aria-hidden />
              Previous
            </Button>
            <span className="min-w-32 text-center text-[13px] font-medium">
              {monthAnchor.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                setMonthAnchor((current) => new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + 1, 1)))
              }
            >
              Next
              <ChevronRight className="size-3.5" aria-hidden />
            </Button>
            <span className="ml-auto text-[11.5px] text-muted-foreground">
              {isLoading ? 'Loading…' : `${items.length} item(s) with a due date in this view`}
            </span>
          </div>

          {tab === 'calendar' ? (
            <div className="overflow-hidden rounded-[var(--radius)] border border-border bg-surface shadow-soft">
              <div className="grid grid-cols-7 border-b border-border bg-surface-muted/40 text-[10.5px] font-medium uppercase tracking-wide text-muted-foreground">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label) => (
                  <div key={label} className="px-2 py-1.5">
                    {label}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {days.map((day) => {
                  const key = isoDay(day);
                  const dayItems = items.filter((item) => dayKeyOf(item.dueDate) === key);
                  const dayProjects = projects.filter((project) => dayKeyOf(project.dueDate) === key);
                  const inMonth = day.getUTCMonth() === monthAnchor.getUTCMonth();
                  const today = key === isoDay(new Date());
                  return (
                    <div
                      key={key}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => handleDrop(event, key)}
                      className={cn(
                        'min-h-24 border-b border-r border-border/60 p-1.5 last:border-r-0',
                        !inMonth && 'bg-surface-muted/30',
                        today && 'bg-accent-soft/30',
                      )}
                    >
                      <p className={cn('mb-1 text-[11px]', inMonth ? 'text-foreground-soft' : 'text-muted-foreground/60')}>
                        {day.getUTCDate()}
                      </p>
                      <div className="space-y-1">
                        {dayProjects.map((project) => (
                          <div
                            key={project.id}
                            draggable
                            onDragStart={(event) => event.dataTransfer.setData('text/plain', `project:${project.id}`)}
                            className="cursor-grab truncate rounded bg-accent-soft px-1.5 py-0.5 text-[10.5px] font-medium text-accent"
                            title={`Project: ${project.name}. Drag to move the due date.`}
                          >
                            ▸ {project.name}
                          </div>
                        ))}
                        {dayItems.map((item) => (
                          <CalendarChip key={item.id} item={item} />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Project timeline</CardTitle>
                <p className="mt-1 text-[11.5px] text-muted-foreground">
                  Drag an item chip or a project bar onto a day column to change its due date.
                </p>
              </CardHeader>
              <CardContent className="space-y-3 overflow-x-auto">
                {isLoading ? (
                  <Skeleton className="h-48 w-full" />
                ) : (
                  <>
                    <div className="flex min-w-[640px] gap-1 pl-36">
                      {days
                        .filter((_, index) => index % 2 === 0)
                        .map((day) => (
                          <span key={isoDay(day)} className="flex-1 text-[10px] text-muted-foreground">
                            {formatShortDate(day.toISOString())}
                          </span>
                        ))}
                    </div>
                    <div className="grid min-w-[640px] grid-cols-2 gap-1.5 pl-36">
                      {days.map((day) => {
                        const key = isoDay(day);
                        return (
                          <div
                            key={key}
                            onDragOver={(event) => event.preventDefault()}
                            onDrop={(event) => handleDrop(event, key)}
                            className="h-16 rounded-[6px] border border-dashed border-border/70 bg-surface-muted/20 p-1 text-[10px] text-muted-foreground"
                            title={`Drop here to set due date ${key}`}
                          >
                            {items
                              .filter((item) => dayKeyOf(item.dueDate) === key)
                              .slice(0, 2)
                              .map((item) => (
                                <div
                                  key={item.id}
                                  draggable
                                  onDragStart={(event) => event.dataTransfer.setData('text/plain', `item:${item.id}`)}
                                  className="mb-0.5 cursor-grab truncate rounded bg-accent-soft px-1 py-0.5 text-[10px] text-accent"
                                  title={`${item.reference} ${item.title}`}
                                >
                                  {item.reference}
                                </div>
                              ))}
                          </div>
                        );
                      })}
                    </div>
                    <div className="min-w-[640px] space-y-2">
                      {[...projects, null].map((project) => {
                        const laneItems = items.filter((item) =>
                          project ? item.projectId === project.id : !item.projectId,
                        );
                        return (
                          <div key={project?.id ?? 'none'} className="flex items-center gap-2">
                            <div className="w-34 shrink-0 truncate text-[12px] font-medium" style={{ width: 136 }}>
                              {project ? project.name : 'No project'}
                            </div>
                            <div
                              className="relative h-10 flex-1 rounded-[6px] border border-border bg-surface-muted/30"
                              onDragOver={(event) => event.preventDefault()}
                              onDrop={(event) => {
                                const rect = event.currentTarget.getBoundingClientRect();
                                const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
                                const dayIndex = Math.min(41, Math.floor(ratio * 42));
                                const day = isoDay(days[dayIndex] ?? days[0]!);
                                handleDrop(event, day);
                              }}
                            >
                              {project ? (
                                <div
                                  draggable
                                  onDragStart={(event) => event.dataTransfer.setData('text/plain', `project:${project.id}`)}
                                  className="absolute top-1 h-3 cursor-grab rounded-full bg-accent/50"
                                  style={barStyle(project, gridStart, gridEnd)}
                                  title={`${project.name} · due ${project.dueDate ? formatShortDate(project.dueDate) : 'not set'}. Drag to a day to change the due date.`}
                                />
                              ) : null}
                              {laneItems.map((item) => {
                                const due = dayKeyOf(item.dueDate);
                                if (!due) return null;
                                const offset = ((new Date(`${due}T00:00:00Z`).getTime() - gridStart.getTime()) / (42 * DAY_MS)) * 100;
                                if (offset < 0 || offset > 100) return null;
                                return (
                                  <div
                                    key={item.id}
                                    draggable
                                    onDragStart={(event) => event.dataTransfer.setData('text/plain', `item:${item.id}`)}
                                    className="absolute bottom-1 max-w-28 cursor-grab truncate rounded bg-surface px-1 text-[10px] shadow-soft"
                                    style={{ left: `calc(${Math.min(96, Math.max(0, offset))}% )` }}
                                    title={`${item.reference} ${item.title}`}
                                  >
                                    {item.reference}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function CalendarChip({ item }: { item: Item }) {
  return (
    <Link
      href={`/${item.type === 'ticket' ? 'tickets' : 'tasks'}/${item.id}`}
      draggable
      onDragStart={(event) => event.dataTransfer.setData('text/plain', `item:${item.id}`)}
      className="block cursor-grab truncate rounded bg-surface-muted px-1.5 py-0.5 text-[10.5px] hover:bg-accent-soft hover:text-accent"
      title={`${item.reference} ${item.title}${item.estimateMinutes ? ` · ${formatMinutes(item.estimateMinutes)} estimate` : ''}`}
    >
      <span className="font-mono text-[9.5px] text-muted-foreground">{item.reference}</span> {item.title}
    </Link>
  );
}

function barStyle(project: Project, gridStart: Date, gridEnd: Date): React.CSSProperties {
  if (!project.startDate && !project.dueDate) {
    return { left: '0%', width: '12%' };
  }
  const start = project.startDate ? new Date(project.startDate).getTime() : new Date(project.dueDate as string).getTime() - 7 * DAY_MS;
  const end = project.dueDate ? new Date(project.dueDate).getTime() : start + 14 * DAY_MS;
  const total = gridEnd.getTime() - gridStart.getTime();
  const left = Math.max(0, Math.min(98, ((start - gridStart.getTime()) / total) * 100));
  const right = Math.max(left + 2, Math.min(100, ((end - gridStart.getTime()) / total) * 100));
  return { left: `${left}%`, width: `${Math.max(2, right - left)}%` };
}
