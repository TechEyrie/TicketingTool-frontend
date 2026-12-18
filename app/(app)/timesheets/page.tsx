'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Check, Clock, Send, X } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PlanWeekCard, TimeInsightsCard } from '@/components/work/time-intelligence';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';
import { formatMinutes, formatShortDate } from '@/lib/format';
import { useTimesheets } from '@/lib/queries';
import type { TimeEntry } from '@/lib/types';

const STATUS_META: Record<string, { label: string; className: string }> = {
  draft: { label: 'Draft', className: 'bg-surface-muted text-muted-foreground' },
  submitted: { label: 'Submitted', className: 'bg-info-soft text-info' },
  approved: { label: 'Approved', className: 'bg-success-soft text-success' },
  rejected: { label: 'Rejected', className: 'bg-danger-soft text-danger' },
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function shiftWeek(week: string, weeks: number): string {
  const date = new Date(`${week}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + weeks * 7);
  return date.toISOString().slice(0, 10);
}

export default function TimesheetsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [week, setWeek] = React.useState(todayIso);
  const [submitting, setSubmitting] = React.useState(false);
  const [deciding, setDeciding] = React.useState<string | null>(null);
  const [rejectNote, setRejectNote] = React.useState<Record<string, string>>({});
  const { data, isLoading } = useTimesheets(week);

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['timesheets'] }),
      queryClient.invalidateQueries({ queryKey: ['item'] }),
      queryClient.invalidateQueries({ queryKey: ['items'] }),
      queryClient.invalidateQueries({ queryKey: ['timer'] }),
    ]);
  }

  async function submitWeek() {
    setSubmitting(true);
    try {
      const result = await apiFetch<{ submitted: number }>('/api/timesheets/submit', {
        method: 'POST',
        body: { week },
      });
      await refresh();
      toast.success(`${result.submitted} entr${result.submitted === 1 ? 'y' : 'ies'} sent for approval.`);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not submit your week.');
    } finally {
      setSubmitting(false);
    }
  }

  async function decide(ids: string[], decision: 'approve' | 'reject', note?: string) {
    if (ids.length === 0) return;
    setDeciding(ids[0] ?? 'batch');
    try {
      const result = await apiFetch<{ updated: number }>('/api/timesheets/decision', {
        method: 'POST',
        body: { ids, decision, note },
      });
      await refresh();
      toast.success(`${result.updated} entr${result.updated === 1 ? 'y' : 'ies'} ${decision === 'approve' ? 'approved' : 'rejected'}.`);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not save that decision.');
    } finally {
      setDeciding(null);
    }
  }

  const submitted = (data?.approvals ?? []).filter((entry) => entry.status === 'submitted');

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold tracking-[-0.02em]">Timesheets</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Your week, billable time, and approvals. Time comes from the server timer and manual logs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setWeek((current) => shiftWeek(current, -1))}>
            Previous
          </Button>
          <Input
            type="date"
            value={week}
            onChange={(event) => setWeek(event.target.value || todayIso())}
            className="h-8 w-36"
            aria-label="Week containing this date"
          />
          <Button size="sm" variant="secondary" onClick={() => setWeek((current) => shiftWeek(current, 1))}>
            Next
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setWeek(todayIso())}>
            This week
          </Button>
          <Button
            size="sm"
            loading={submitting}
            disabled={!data || data.mine.draftCount === 0}
            onClick={() => void submitWeek()}
          >
            <Send className="size-3.5" aria-hidden />
            Submit my week
          </Button>
        </div>
      </header>

      {isLoading || !data ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <Card>
            <CardHeader>
              <CardTitle>My week</CardTitle>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-[12px] text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Clock className="size-3.5" aria-hidden />
                  {formatShortDate(data.weekStart)} – {formatShortDate(data.weekEnd)}
                </span>
                <span>{formatMinutes(data.mine.minutes)} logged</span>
                <span>{formatMinutes(data.mine.billableMinutes)} billable</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.mine.entries.length === 0 ? (
                <p className="py-6 text-center text-[12.5px] text-muted-foreground">
                  No time in this week. Start the timer in the top bar or log time on a task.
                </p>
              ) : (
                data.mine.entries.map((entry) => (
                  <TimesheetRow key={entry.id} entry={entry} onSaved={refresh} />
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Approvals</CardTitle>
              {data.canApprove && submitted.length > 0 ? (
                <Button
                  size="sm"
                  className="h-7"
                  loading={deciding === 'batch'}
                  onClick={() => void decide(submitted.map((entry) => entry.id), 'approve')}
                >
                  Approve all submitted
                </Button>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-2">
              {!data.canApprove ? (
                <p className="py-6 text-center text-[12.5px] text-muted-foreground">
                  Only owners and admins can approve time. Submit your week and they will see it here.
                </p>
              ) : data.approvals.length === 0 ? (
                <p className="py-6 text-center text-[12.5px] text-muted-foreground">
                  Nobody has submitted time for this week yet.
                </p>
              ) : (
                data.approvals.map((entry) => {
                  const meta = STATUS_META[entry.status ?? 'draft'] ?? STATUS_META.draft;
                  return (
                    <div key={entry.id} className="rounded-[8px] border border-border bg-surface-muted/30 p-2.5">
                      <div className="flex items-center gap-2">
                        <span className="tabular w-14 shrink-0 text-[12.5px] font-medium">
                          {formatMinutes(entry.minutes)}
                        </span>
                        <span className="min-w-0 flex-1 text-[12px]">
                          <span className="block truncate font-medium">
                            {entry.userName}
                            {entry.item ? ` · ${entry.item.reference}` : ''}
                          </span>
                          <span className="block truncate text-[11.5px] text-muted-foreground">
                            {entry.note || 'No note'} · {formatShortDate(entry.spentOn)}
                            {entry.billable === false ? ' · Non-billable' : ''}
                          </span>
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium ${meta?.className ?? ''}`}>
                          {meta?.label ?? entry.status}
                        </span>
                      </div>
                      {entry.item ? (
                        <Link
                          href={`/${entry.item.type === 'ticket' ? 'tickets' : 'tasks'}/${entry.item.id}`}
                          className="mt-1 inline-block text-[11.5px] text-accent hover:underline"
                        >
                          Open {entry.item.reference}
                        </Link>
                      ) : null}
                      {entry.status === 'submitted' ? (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <Button
                            size="sm"
                            className="h-7"
                            loading={deciding === entry.id}
                            onClick={() => void decide([entry.id], 'approve')}
                          >
                            <Check className="size-3.5" aria-hidden />
                            Approve
                          </Button>
                          <Input
                            value={rejectNote[entry.id] ?? ''}
                            onChange={(event) =>
                              setRejectNote((current) => ({ ...current, [entry.id]: event.target.value }))
                            }
                            placeholder="Reason for rejection (optional)"
                            className="h-7 min-w-32 flex-1 text-[12px]"
                          />
                          <Button
                            size="sm"
                            variant="secondary"
                            className="h-7"
                            disabled={deciding === entry.id}
                            onClick={() => void decide([entry.id], 'reject', rejectNote[entry.id] || undefined)}
                          >
                            <X className="size-3.5" aria-hidden />
                            Reject
                          </Button>
                        </div>
                      ) : entry.status === 'rejected' && entry.rejectionNote ? (
                        <p className="mt-1 text-[11.5px] text-danger">Rejected: {entry.rejectionNote}</p>
                      ) : null}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <TimeInsightsCard week={week} />
        <PlanWeekCard week={week} />
      </div>
    </div>
  );
}

function TimesheetRow({ entry, onSaved }: { entry: TimeEntry; onSaved: () => Promise<void> }) {
  const toast = useToast();
  const [minutes, setMinutes] = React.useState(String(entry.minutes));
  const [note, setNote] = React.useState(entry.note ?? '');
  const [billable, setBillable] = React.useState(entry.billable !== false);
  const [saving, setSaving] = React.useState(false);
  const locked = entry.status === 'approved';
  const meta = STATUS_META[entry.status ?? 'draft'] ?? STATUS_META.draft;
  const dirty =
    Number(minutes) !== entry.minutes || note !== (entry.note ?? '') || billable !== (entry.billable !== false);

  React.useEffect(() => {
    setMinutes(String(entry.minutes));
    setNote(entry.note ?? '');
    setBillable(entry.billable !== false);
  }, [entry.minutes, entry.note, entry.billable]);

  async function save() {
    const value = Math.round(Number(minutes));
    if (!Number.isFinite(value) || value < 1 || value > 1440) {
      toast.error('Minutes must be between 1 and 1440.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch(`/api/time/${entry.id}`, {
        method: 'PATCH',
        body: { minutes: value, note: note.trim() || null, billable },
      });
      await onSaved();
      toast.success('Time entry updated.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not save that entry.');
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    try {
      await apiFetch(`/api/time/${entry.id}`, { method: 'DELETE' });
      await onSaved();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not remove that entry.');
    }
  }

  return (
    <div className="rounded-[8px] border border-border p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 flex-1 text-[12px]">
          <span className="block truncate font-medium">
            {entry.item ? `${entry.item.reference} · ${entry.item.title}` : 'Item'}
          </span>
          <span className="block text-[11.5px] text-muted-foreground">
            {formatShortDate(entry.spentOn)} · {entry.source === 'timer' ? 'Timer' : 'Manual'}
          </span>
        </span>
        <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium ${meta?.className ?? ''}`}>
          {meta?.label ?? entry.status}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Input
          value={minutes}
          onChange={(event) => setMinutes(event.target.value)}
          inputMode="numeric"
          disabled={locked}
          className="h-8 w-16"
          aria-label="Minutes"
        />
        <Input
          value={note}
          onChange={(event) => setNote(event.target.value)}
          disabled={locked}
          placeholder="Note"
          className="h-8 min-w-32 flex-1"
          aria-label="Note"
        />
        <label className="flex items-center gap-1.5 text-[12px] text-foreground-soft">
          <input
            type="checkbox"
            checked={billable}
            disabled={locked}
            onChange={(event) => setBillable(event.target.checked)}
            className="size-3.5 accent-[var(--accent)]"
          />
          Billable
        </label>
        {!locked ? (
          <>
            <Button size="sm" variant="secondary" className="h-8" disabled={!dirty} loading={saving} onClick={() => void save()}>
              Save
            </Button>
            <button
              type="button"
              onClick={() => void remove()}
              className="text-[11.5px] text-muted-foreground hover:text-danger"
            >
              Delete
            </button>
          </>
        ) : null}
      </div>
      {entry.status === 'rejected' && entry.rejectionNote ? (
        <p className="mt-1 text-[11.5px] text-danger">
          Rejected: {entry.rejectionNote}. Edit and save to send it again.
        </p>
      ) : null}
    </div>
  );
}
