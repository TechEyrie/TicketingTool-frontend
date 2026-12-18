'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Clock, MessageSquare, Send, UserCheck } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';

import { useSession } from '@/components/session-provider';
import { PriorityPill, SlaPill, StatusPill } from '@/components/work/pills';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';
import { formatDate, PRIORITY_META } from '@/lib/format';
import { invalidateWork, useItem, useItems } from '@/lib/queries';
import type { Item, Priority } from '@/lib/types';
import { timeAgo } from '@/lib/utils';

const PRIORITY_ORDER: Priority[] = ['low', 'normal', 'high', 'urgent'];
const RANK: Record<string, number> = { urgent: 4, high: 3, normal: 2, low: 1 };

function sortQueue(items: Item[]): Item[] {
  return [...items].sort((a, b) => {
    const p = (RANK[b.priority] ?? 0) - (RANK[a.priority] ?? 0);
    if (p !== 0) return p;
    const ad = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
    const bd = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
    return ad - bd;
  });
}

export default function TriagePage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { session } = useSession();
  const [kind, setKind] = React.useState<'ticket' | 'task'>('ticket');
  const [index, setIndex] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [comment, setComment] = React.useState('');
  const [sending, setSending] = React.useState(false);
  const commentRef = React.useRef<HTMLInputElement>(null);

  const tickets = useItems({
    type: 'ticket',
    status: ['open', 'in_progress', 'waiting_client'],
    sort: 'due',
  });
  const tasks = useItems({
    type: 'task',
    status: ['backlog', 'todo', 'in_progress', 'review'],
    sort: 'due',
  });
  const query = kind === 'ticket' ? tickets : tasks;
  const queue = React.useMemo(() => sortQueue(query.data?.items ?? []), [query.data?.items]);
  const active = queue[Math.min(index, Math.max(0, queue.length - 1))] ?? null;
  const detail = useItem(active?.id ?? '');

  React.useEffect(() => {
    if (index >= queue.length) setIndex(Math.max(0, queue.length - 1));
  }, [queue.length, index]);

  React.useEffect(() => {
    setComment('');
  }, [active?.id]);

  async function patch(values: Record<string, unknown>, message: string) {
    if (!active || busy) return;
    setBusy(true);
    try {
      await apiFetch(`/api/items/${active.id}`, { method: 'PATCH', body: values });
      await invalidateWork(queryClient);
      toast.success(message);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'That change did not save.');
    } finally {
      setBusy(false);
    }
  }

  function next() {
    setIndex((current) => Math.min(queue.length - 1, current + 1));
  }
  function prev() {
    setIndex((current) => Math.max(0, current - 1));
  }

  async function sendComment() {
    if (!active) return;
    const body = comment.trim();
    if (!body) return;
    setSending(true);
    try {
      await apiFetch(`/api/items/${active.id}/comments`, {
        method: 'POST',
        body: { body, internal: true },
      });
      setComment('');
      await detail.refetch();
      await invalidateWork(queryClient);
      toast.success('Note added.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'The note did not save.');
    } finally {
      setSending(false);
    }
  }

  React.useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        if (event.key === 'Escape') (target as HTMLInputElement).blur();
        return;
      }
      if (!active || event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === 'j' || event.key === 'ArrowDown') {
        event.preventDefault();
        next();
      } else if (key === 'k' || event.key === 'ArrowUp') {
        event.preventDefault();
        prev();
      } else if (key === 'a' && session?.user.id) {
        void patch({ assigneeId: session.user.id }, `Assigned to you.`);
      } else if (key === 'p') {
        const current = PRIORITY_ORDER.indexOf(active.priority);
        const nextPriority = PRIORITY_ORDER[(current + 1) % PRIORITY_ORDER.length] ?? 'normal';
        void patch({ priority: nextPriority }, `Priority set to ${PRIORITY_META[nextPriority].label}.`);
      } else if (key === 's') {
        const until = new Date(Date.now() + 86_400_000).toISOString();
        void patch({ snoozeUntil: until }, 'Snoozed for one day.');
      } else if (key === 'r') {
        void patch(
          { status: active.type === 'ticket' ? 'resolved' : 'done' },
          active.type === 'ticket' ? 'Ticket resolved.' : 'Task done.',
        );
      } else if (key === 'c') {
        event.preventDefault();
        commentRef.current?.focus();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [active, busy, session?.user.id, queue.length]);

  const total = queue.length;
  const slaState = active?.sla;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold tracking-[-0.02em]">Triage mode</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            One item at a time. Keys: A assign to me, P priority, S snooze 1 day, R resolve, C note, J/K next and back.
          </p>
        </div>
        <Tabs
          value={kind}
          onChange={(value) => {
            setKind(value);
            setIndex(0);
          }}
          options={[
            { value: 'ticket', label: 'Tickets', count: tickets.data?.total },
            { value: 'task', label: 'Tasks', count: tasks.data?.total },
          ]}
        />
      </header>

      {query.isLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : !active ? (
        <div className="rounded-[var(--radius)] border border-border bg-surface p-10 text-center shadow-soft">
          <p className="text-[14px] font-semibold">Queue is clear</p>
          <p className="mt-1 text-[12.5px] text-muted-foreground">
            No open {kind === 'ticket' ? 'tickets' : 'tasks'} left to triage. Snoozed items come back when their time is up.
          </p>
        </div>
      ) : (
        <div className="mx-auto max-w-3xl space-y-3">
          <div className="flex items-center justify-between gap-2 text-[12px] text-muted-foreground">
            <Button size="sm" variant="secondary" onClick={prev} disabled={index === 0}>
              <ArrowLeft className="size-3.5" aria-hidden /> Back (K)
            </Button>
            <span className="tabular">
              {index + 1} / {total}
            </span>
            <Button size="sm" variant="secondary" onClick={next} disabled={index >= total - 1}>
              Next (J) <ArrowRight className="size-3.5" aria-hidden />
            </Button>
          </div>

          <Card>
            <CardContent className="space-y-4 pt-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11.5px] text-muted-foreground">{active.reference}</span>
                <StatusPill status={active.status} />
                <PriorityPill priority={active.priority} />
                <SlaPill sla={active.sla} status={active.status} />
                {active.snoozeUntil ? (
                  <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10.5px] text-muted-foreground">
                    Snoozed until {formatDate(active.snoozeUntil)}
                  </span>
                ) : null}
              </div>
              <h2 className="text-[20px] font-semibold leading-7 tracking-[-0.02em]">{active.title}</h2>
              <p className="whitespace-pre-wrap text-[13px] leading-6 text-foreground-soft">
                {active.description || 'No description yet.'}
              </p>

              <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-muted-foreground">
                <span>Client: {active.client?.name ?? 'none'}</span>
                <span>Project: {active.project?.name ?? 'none'}</span>
                <span>Assignee: {active.assignee?.name ?? 'nobody'}</span>
                <span className="flex items-center gap-1">
                  <Clock className="size-3" aria-hidden />
                  Due: {active.dueDate ? formatDate(active.dueDate) : 'none'}
                </span>
                {!slaState?.firstResponseAt && slaState ? (
                  <span>First response by {new Date(slaState.responseDueAt).toLocaleString()}</span>
                ) : null}
                {active.tags.length > 0 ? <span>Tags: {active.tags.join(', ')}</span> : null}
              </div>

              <div className="flex flex-wrap gap-1.5 border-t border-border pt-3">
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-7"
                  disabled={busy}
                  onClick={() => void patch({ assigneeId: session?.user.id ?? null }, 'Assigned to you.')}
                >
                  <UserCheck className="size-3.5" aria-hidden /> Assign to me (A)
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-7"
                  disabled={busy}
                  onClick={() => {
                    const current = PRIORITY_ORDER.indexOf(active.priority);
                    const nextPriority = PRIORITY_ORDER[(current + 1) % PRIORITY_ORDER.length] ?? 'normal';
                    void patch({ priority: nextPriority }, `Priority set to ${PRIORITY_META[nextPriority].label}.`);
                  }}
                >
                  <ArrowUp className="size-3.5" aria-hidden /> Priority (P): {PRIORITY_META[active.priority].label}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-7"
                  disabled={busy}
                  onClick={() => void patch({ snoozeUntil: new Date(Date.now() + 86_400_000).toISOString() }, 'Snoozed for one day.')}
                >
                  <ArrowDown className="size-3.5" aria-hidden /> Snooze 1 day (S)
                </Button>
                <Button
                  size="sm"
                  className="h-7"
                  disabled={busy}
                  onClick={() =>
                    void patch(
                      { status: active.type === 'ticket' ? 'resolved' : 'done' },
                      active.type === 'ticket' ? 'Ticket resolved.' : 'Task done.',
                    )
                  }
                >
                  Resolve (R)
                </Button>
                <Link
                  href={`/${active.type === 'ticket' ? 'tickets' : 'tasks'}/${active.id}`}
                  className="ml-auto self-center text-[12px] text-accent hover:underline"
                >
                  Open full page
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-2 pt-4">
              <p className="flex items-center gap-1.5 text-[12px] font-medium">
                <MessageSquare className="size-3.5 text-muted-foreground" aria-hidden /> Recent comments
              </p>
              {(detail.data?.comments ?? []).length === 0 ? (
                <p className="text-[12px] text-muted-foreground">No comments yet.</p>
              ) : (
                <ul className="space-y-1.5">
                  {(detail.data?.comments ?? []).slice(-3).map((row) => (
                    <li key={row.id} className="text-[12px] leading-5 text-foreground-soft">
                      <span className="font-medium">{row.authorName}</span>
                      {row.internal ? ' (internal)' : ''}: {row.body.slice(0, 240)}
                      <span className="ml-1.5 text-[11px] text-muted-foreground">{timeAgo(row.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex items-center gap-2 pt-1">
                <Input
                  ref={commentRef}
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      void sendComment();
                    }
                  }}
                  placeholder="Add an internal note (C)…"
                  className="h-8"
                />
                <Button size="sm" variant="secondary" disabled={!comment.trim()} loading={sending} onClick={() => void sendComment()}>
                  <Send className="size-3.5" aria-hidden /> Add
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
