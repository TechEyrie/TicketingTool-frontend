'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Check, Play } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';

import { Tooltip } from '@/components/ui/tooltip';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';
import { dueLabel, isOverdue } from '@/lib/format';
import { invalidateWork, useItems } from '@/lib/queries';
import { useRunningTimer, useStartTimer } from '@/lib/timer';
import type { Item } from '@/lib/types';
import { cn } from '@/lib/utils';

/** My overdue and soon-due work, with one-click Done and Start timer. Hidden when empty. */
export function MyDay() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const running = useRunningTimer();
  const startTimer = useStartTimer();
  const { data, isLoading } = useItems({ assigneeId: 'me', dueWithin: 2, sort: 'due' });
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const items = (data?.items ?? []).filter((item) => item.dueDate).slice(0, 6);
  if (isLoading || items.length === 0) return null;

  async function markDone(item: Item) {
    if (busyId) return;
    const doneStatus = item.type === 'ticket' ? 'resolved' : 'done';
    setBusyId(item.id);
    try {
      await apiFetch(`/api/items/${item.id}`, { method: 'PATCH', body: { status: doneStatus } });
      await invalidateWork(queryClient);
      toast.success(`${item.reference} is ${doneStatus}.`, {
        label: 'Undo',
        onClick: () => {
          void apiFetch(`/api/items/${item.id}`, { method: 'PATCH', body: { status: item.status } })
            .then(() => invalidateWork(queryClient))
            .catch((caught: unknown) =>
              toast.error(caught instanceof ApiError ? caught.message : 'We could not undo that.'),
            );
        },
      });
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'That change did not save. Try again.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="overflow-hidden rounded-[var(--radius)] border border-accent/30 bg-surface shadow-soft">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
        <h2 className="flex items-center gap-2 text-[13.5px] font-semibold">
          My day
          <span className="rounded-full bg-accent-soft px-1.5 py-0.5 text-[10.5px] font-medium text-accent">
            {items.length}
          </span>
        </h2>
        <Link href="/tasks?assignee=me" className="text-[12px] text-accent hover:underline">
          My work
        </Link>
      </header>
      <p className="border-b border-border/70 px-4 py-1.5 text-[11.5px] leading-4 text-muted-foreground">
        Yours, overdue or due in the next 2 days. Tick it done, or start the timer here and stop it
        in the top bar to log the time.
      </p>
      <ul className="divide-y divide-border/70">
        {items.map((item) => {
          const due = dueLabel(item.dueDate);
          const late = isOverdue(item.dueDate, item.status);
          const timerHere = running?.itemId === item.id;
          return (
            <li key={item.id} className="flex items-center gap-1.5 px-4 py-1">
              <Link
                href={`/${item.type === 'ticket' ? 'tickets' : 'tasks'}/${item.id}`}
                className="flex min-w-0 flex-1 items-center gap-2 py-2"
              >
                <span className="shrink-0 font-mono text-[10.5px] text-muted-foreground">{item.reference}</span>
                <span className="truncate text-[12.5px] font-medium">{item.title}</span>
              </Link>
              <span className={cn('hidden shrink-0 pl-2 text-[11.5px] sm:block', late ? 'text-danger' : 'text-warning')}>
                {due.text}
              </span>
              {item.type === 'task' ? (
                <Tooltip
                  side="top"
                  label={timerHere ? 'The timer is running. Stop it in the top bar.' : 'Start a timer. Stop it in the top bar to log the time.'}
                >
                  <button
                    type="button"
                    disabled={Boolean(running)}
                    onClick={() => {
                      void startTimer(item.id)
                        .then(() => toast.info(`Timer started on ${item.reference}.`))
                        .catch((caught: unknown) =>
                          toast.error(caught instanceof ApiError ? caught.message : 'We could not start the timer.'),
                        );
                    }}
                    aria-label={`Start a timer on ${item.reference}`}
                    className="flex size-7 items-center justify-center rounded-[7px] text-muted-foreground transition-colors hover:bg-surface-muted hover:text-accent disabled:opacity-40"
                  >
                    <Play className="size-3.5" />
                  </button>
                </Tooltip>
              ) : null}
              <Tooltip side="top" label={`Mark ${item.reference} as ${item.type === 'ticket' ? 'resolved' : 'done'}. You can undo it.`}>
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void markDone(item)}
                  aria-label={`Mark ${item.reference} as done`}
                  className="flex size-7 items-center justify-center rounded-[7px] text-muted-foreground transition-colors hover:bg-success-soft hover:text-success disabled:opacity-40"
                >
                  <Check className="size-3.5" />
                </button>
              </Tooltip>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
