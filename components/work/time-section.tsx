'use client';

import { Clock, Play, Square, Trash2 } from 'lucide-react';
import * as React from 'react';

import { MentionText } from '@/components/work/mention-text';
import { MentionTextarea } from '@/components/work/mention-textarea';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useLogTime, usePeople } from '@/lib/queries';
import { ApiError, apiFetch } from '@/lib/api';
import { formatMinutes, formatShortDate } from '@/lib/format';
import { useRunningTimer, useStartTimer, useStopTimer } from '@/lib/timer';
import type { TimeEntry } from '@/lib/types';
import { useQueryClient } from '@tanstack/react-query';

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  approved: 'Approved',
  rejected: 'Rejected',
};

export function TimeSection({ itemId, entries, minutes }: { itemId: string; entries: TimeEntry[]; minutes: number }) {
  const [value, setValue] = React.useState('');
  const [note, setNote] = React.useState('');
  const [billable, setBillable] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const toast = useToast();
  const log = useLogTime(itemId);
  const { data: peopleData } = usePeople();
  const team = (peopleData?.people ?? []).filter((person) => person.role !== 'client');
  const queryClient = useQueryClient();
  const running = useRunningTimer();
  const startTimer = useStartTimer();
  const stopTimer = useStopTimer();
  const [busy, setBusy] = React.useState(false);

  async function submit() {
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Add how many minutes you spent.');
      return;
    }
    setError(null);
    try {
      await log.mutateAsync({ minutes: Math.round(amount), note: note.trim() || undefined, billable });
      setValue('');
      setNote('');
      toast.success('Time logged.');
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'We could not save that time.');
    }
  }

  async function remove(id: string) {
    try {
      await apiFetch(`/api/time/${id}`, { method: 'DELETE' });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['item'] }),
        queryClient.invalidateQueries({ queryKey: ['timesheets'] }),
        queryClient.invalidateQueries({ queryKey: ['timer'] }),
      ]);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not remove it.');
    }
  }

  async function toggleTimer() {
    if (busy) return;
    setBusy(true);
    try {
      if (running?.itemId === itemId) {
        const entry = await stopTimer({ note: 'Timer', billable });
        toast.success(`Logged ${formatMinutes(entry.minutes)}.`, {
          label: 'Undo',
          onClick: () => {
            void apiFetch(`/api/time/${entry.id}`, { method: 'DELETE' })
              .then(() => queryClient.invalidateQueries({ queryKey: ['item'] }))
              .catch((caught: unknown) =>
                toast.error(caught instanceof ApiError ? caught.message : 'We could not undo that.'),
              );
          },
        });
      } else {
        await startTimer(itemId, billable);
        toast.info('Timer started. Stop it here or in the top bar to log the time.');
      }
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not change the timer.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-[var(--radius)] border border-border bg-surface shadow-soft">
      <header className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <h2 className="text-[13px] font-semibold">Time</h2>
        <span className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
          <Clock className="size-3.5" aria-hidden />
          {formatMinutes(minutes)} logged
        </span>
      </header>

      {entries.length > 0 ? (
        <ul className="divide-y divide-border/70">
          {entries.slice(0, 8).map((entry) => (
            <li key={entry.id} className="group flex items-center gap-2 px-4 py-2">
              <span className="tabular w-16 shrink-0 text-[12.5px] font-medium">
                {formatMinutes(entry.minutes)}
              </span>
              <span className="min-w-0 flex-1 truncate text-[12px] text-muted-foreground">
                {entry.note ? <MentionText text={entry.note} people={team} /> : 'No note'} · {entry.userName} · {formatShortDate(entry.spentOn)}
                {entry.billable === false ? ' · Non-billable' : ''}
                {entry.status && entry.status !== 'draft' ? ` · ${STATUS_LABEL[entry.status] ?? entry.status}` : ''}
              </span>
              {entry.status !== 'approved' ? (
                <button
                  type="button"
                  onClick={() => void remove(entry.id)}
                  className="rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
                  aria-label="Remove this time entry"
                >
                  <Trash2 className="size-3.5" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        className="flex flex-wrap items-end gap-2 border-t border-border bg-surface-muted/30 p-3"
      >
        <label className="w-20">
          <span className="mb-1 block text-[11.5px] text-muted-foreground">Minutes</span>
          <Input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            inputMode="numeric"
            placeholder="45"
            className="h-8"
            invalid={Boolean(error)}
          />
        </label>
        <label className="min-w-32 flex-1">
          <span className="mb-1 block text-[11.5px] text-muted-foreground">Note</span>
          <MentionTextarea
            value={note}
            onChange={setNote}
            onSubmit={() => void submit()}
            singleLine
            placeholder="What did you work on?"
            className="h-8 py-1.5"
          />
        </label>
        <label className="flex h-8 items-center gap-1.5 text-[12px] text-foreground-soft">
          <input
            type="checkbox"
            checked={billable}
            onChange={(event) => setBillable(event.target.checked)}
            className="size-3.5 accent-[var(--accent)]"
          />
          Billable
        </label>
        <Button type="submit" size="sm" variant="secondary" loading={log.isPending}>
          Log
        </Button>
        <Button
          type="button"
          size="sm"
          variant={running?.itemId === itemId ? 'primary' : 'secondary'}
          disabled={busy || Boolean(running && running.itemId !== itemId)}
          title={
            running && running.itemId !== itemId
              ? `A timer is already running on ${running.reference}. Stop it first.`
              : 'Start or stop the server timer on this item.'
          }
          onClick={() => void toggleTimer()}
        >
          {running?.itemId === itemId ? (
            <>
              <Square className="size-3 fill-current" aria-hidden />
              Stop timer
            </>
          ) : (
            <>
              <Play className="size-3" aria-hidden />
              Start timer
            </>
          )}
        </Button>
        {running?.itemId === itemId ? (
          <span className="w-full text-[11.5px] text-muted-foreground">
            Timer is running. The top bar shows the clock.
          </span>
        ) : null}
        {error ? <p className="w-full text-[12px] text-danger">{error}</p> : null}
      </form>
    </section>
  );
}
