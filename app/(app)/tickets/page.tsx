'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Mic, Plus, Scale, Sparkles, Ticket, Undo2, X } from 'lucide-react';
import * as React from 'react';

import { BulkAiDialog } from '@/components/work/bulk-ai-dialog';
import { NewItemDialog } from '@/components/work/new-item-dialog';
import { QuickAdd } from '@/components/work/quick-add';
import { VoiceMemoDialog } from '@/components/work/voice-memo-dialog';
import { ItemFilters, type FeedFilter } from '@/components/work/item-filters';
import { ItemRow } from '@/components/work/item-row';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Select } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';
import { NEW_ITEM_EVENT } from '@/lib/assistant-events';
import { invalidateWork, useItems, usePeople, useProjects } from '@/lib/queries';
import type { QuickAddPreset } from '@/lib/quick-add';
import { PRIORITY_META, statusMeta, TICKET_STATUSES } from '@/lib/format';

export default function TicketsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [filter, setFilter] = React.useState<FeedFilter>({});
  const [creating, setCreating] = React.useState(false);
  const [show, setShow] = React.useState<'open' | 'all'>('open');
  const [preset, setPreset] = React.useState<QuickAddPreset | null>(null);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = React.useState(false);
  const [bulkAiOpen, setBulkAiOpen] = React.useState(false);
  const [voiceOpen, setVoiceOpen] = React.useState(false);
  const [autoResult, setAutoResult] = React.useState<{ rows: Array<{ reference: string; name: string; reason: string }>; undo: Array<{ id: string; values: Record<string, unknown> }> } | null>(null);
  const { data: peopleData } = usePeople();
  const { data: projectData } = useProjects();

  function openCreate() {
    setPreset(null);
    setCreating(true);
  }

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('new') === '1') setCreating(true);
    if (params.get('status')) setFilter({ status: params.get('status') ?? undefined });
    if (params.get('sla')) setFilter({ sla: params.get('sla') ?? undefined });
  }, []);

  React.useEffect(() => {
    function onNewItem(event: Event) {
      const detail = (event as CustomEvent<{ type?: string }>).detail;
      if (detail?.type === 'ticket') openCreate();
    }
    window.addEventListener(NEW_ITEM_EVENT, onNewItem);
    return () => window.removeEventListener(NEW_ITEM_EVENT, onNewItem);
  }, []);

  React.useEffect(() => {
    setSelected(new Set());
  }, [filter, show]);

  const query = useItems({
    type: 'ticket',
    status: filter.status
      ? [filter.status]
      : show === 'open'
        ? ['open', 'in_progress', 'waiting_client']
        : undefined,
    assigneeId: filter.assigneeId,
    priority: filter.priority,
    projectId: filter.projectId,
    q: filter.q,
    overdue: filter.overdue,
    unassigned: filter.unassigned,
    sla: filter.sla,
    sort: 'due',
  });

  const items = query.data?.items ?? [];
  const counts = query.data?.counts ?? {};
  const selectedItems = items.filter((item) => selected.has(item.id));
  const allSelected = items.length > 0 && selectedItems.length === items.length;

  function toggle(id: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function bulk(patch: Record<string, unknown>) {
    const ids = selectedItems.map((item) => item.id);
    if (ids.length === 0) return;
    setBulkBusy(true);
    try {
      const result = await apiFetch<{ updated: number }>('/api/items/bulk', {
        method: 'PATCH',
        body: { ids, ...patch },
      });
      setSelected(new Set());
      await invalidateWork(queryClient);
      toast.success(`${result.updated} ticket${result.updated === 1 ? '' : 's'} updated.`);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'That change did not save. Try again.');
    } finally {
      setBulkBusy(false);
    }
  }

  async function autoAssign() {
    const ids = selectedItems.map((item) => item.id);
    setBulkBusy(true);
    try {
      const result = await apiFetch<{ rows: Array<{ reference: string; name: string; reason: string }>; undo: Array<{ id: string; values: Record<string, unknown> }>; updated: number }>('/api/planning/auto-assign', {
        method: 'POST',
        body: ids.length > 0 ? { ids } : {},
      });
      setAutoResult({ rows: result.rows, undo: result.undo });
      setSelected(new Set());
      await invalidateWork(queryClient);
      toast.success(`${result.updated} ticket${result.updated === 1 ? '' : 's'} balanced across the team.`);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Auto-assign could not run.');
    } finally {
      setBulkBusy(false);
    }
  }

  async function undoAutoAssign() {
    if (!autoResult) return;
    setBulkBusy(true);
    try {
      await apiFetch('/api/assistant/bulk-undo', { method: 'POST', body: { changes: autoResult.undo } });
      setAutoResult(null);
      await invalidateWork(queryClient);
      toast.success('Auto-assign undone.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Undo did not work.');
    } finally {
      setBulkBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold tracking-[-0.02em]">Tickets</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Requests from clients and the team. Nothing gets lost.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Tabs
            value={show}
            onChange={setShow}
            options={[
              { value: 'open', label: 'Open', count: (counts.open ?? 0) + (counts.in_progress ?? 0) + (counts.waiting_client ?? 0) },
              { value: 'all', label: 'All' },
            ]}
          />
          <Button size="sm" variant="secondary" onClick={() => setVoiceOpen(true)}>
            <Mic className="size-3.5" aria-hidden />
            Voice memo
          </Button>
          <Button size="sm" onClick={() => openCreate()}>
            <Plus className="size-3.5" aria-hidden />
            New ticket
          </Button>
        </div>
      </header>

      <div className="rounded-[10px] border border-border bg-surface px-3 py-2.5 shadow-soft">
        <QuickAdd
          type="ticket"
          onParsed={(next) => {
            setPreset(next);
            setCreating(true);
          }}
        />
      </div>

      <ItemFilters
        filter={filter}
        onChange={setFilter}
        statuses={TICKET_STATUSES.map((status) => ({ value: status, label: statusMeta(status).label }))}
        projects={projectData?.projects.map((project) => ({ id: project.id, name: project.name }))}
      />

      {selected.size > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-accent/30 bg-accent-soft/40 px-3 py-2">
          <span className="text-[12.5px] font-medium text-foreground">{selected.size} selected</span>
          <Select
            value=""
            disabled={bulkBusy}
            onChange={(event) => {
              if (event.target.value) void bulk({ status: event.target.value });
            }}
            className="h-8 w-36 bg-surface text-[12px]"
            aria-label="Move selected tickets to a status"
          >
            <option value="">Move to…</option>
            {TICKET_STATUSES.map((status) => (
              <option key={status} value={status}>
                {statusMeta(status).label}
              </option>
            ))}
          </Select>
          <Select
            value=""
            disabled={bulkBusy}
            onChange={(event) => {
              const value = event.target.value;
              if (value) void bulk({ assigneeId: value === 'nobody' ? null : value });
            }}
            className="h-8 w-40 bg-surface text-[12px]"
            aria-label="Assign selected tickets to a person"
          >
            <option value="">Assign to…</option>
            <option value="nobody">Nobody</option>
            {(peopleData?.people ?? []).map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </Select>
          <Select
            value=""
            disabled={bulkBusy}
            onChange={(event) => {
              if (event.target.value) void bulk({ priority: event.target.value });
            }}
            className="h-8 w-36 bg-surface text-[12px]"
            aria-label="Set the priority of selected tickets"
          >
            <option value="">Priority…</option>
            {Object.entries(PRIORITY_META).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label}
              </option>
            ))}
          </Select>
          <button
            type="button"
            onClick={() => void autoAssign()}
            disabled={bulkBusy}
            className="flex h-8 items-center gap-1.5 rounded-[8px] border border-border bg-surface px-2.5 text-[12px] font-medium text-foreground-soft transition-colors hover:border-border-strong disabled:opacity-60"
          >
            <Scale className="size-3" aria-hidden />
            Auto-assign
          </button>
          <button
            type="button"
            onClick={() => setBulkAiOpen(true)}
            className="flex h-8 items-center gap-1.5 rounded-[8px] border border-accent/40 bg-surface px-2.5 text-[12px] font-medium text-accent transition-colors hover:border-accent/70"
          >
            <Sparkles className="size-3" aria-hidden />
            Ask AI to change selected
          </button>
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="ml-auto flex h-8 items-center gap-1 rounded-[8px] px-2 text-[12px] text-muted-foreground transition-colors hover:bg-surface hover:text-foreground"
          >
            <X className="size-3" aria-hidden />
            Clear
          </button>
        </div>
      ) : null}

      {autoResult ? (
        <div className="rounded-[10px] border border-border bg-surface px-3 py-2.5 text-[12px] shadow-soft">
          <div className="mb-1 flex items-center justify-between gap-2">
            <p className="font-medium">Auto-assign result</p>
            <button
              type="button"
              onClick={() => void undoAutoAssign()}
              disabled={bulkBusy || autoResult.undo.length === 0}
              className="flex items-center gap-1 rounded-[7px] border border-border px-2 py-1 text-[11.5px] text-foreground-soft hover:border-border-strong disabled:opacity-50"
            >
              <Undo2 className="size-3" aria-hidden />
              Undo
            </button>
          </div>
          <ul className="space-y-1 text-muted-foreground">
            {autoResult.rows.slice(0, 8).map((row, index) => (
              <li key={index}>
                <span className="font-mono text-[11px]">{row.reference}</span> → <span className="text-foreground-soft">{row.name}</span> · {row.reason}
              </li>
            ))}
          </ul>
          {autoResult.rows.length > 8 ? (
            <p className="mt-1 text-[11px] text-muted-foreground">And {autoResult.rows.length - 8} more.</p>
          ) : null}
        </div>
      ) : null}

      {query.isLoading ? (
        <div className="space-y-2 rounded-[var(--radius)] border border-border bg-surface p-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      ) : query.isError ? (
        <div className="rounded-[var(--radius)] border border-border bg-surface p-6 text-center">
          <p className="text-[13.5px] font-medium">We could not load the tickets</p>
          <Button size="sm" variant="secondary" className="mt-3" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title={show === 'open' ? 'No open tickets' : 'No tickets yet'}
          description="When a client raises a ticket in their portal, it lands here with the whole conversation."
          action={
            <Button size="sm" variant="secondary" onClick={() => openCreate()}>
              Add one yourself
            </Button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-[var(--radius)] border border-border bg-surface shadow-soft">
          <div className="flex items-center gap-3 border-b border-border bg-surface-muted/40 px-3 py-1.5 text-[10.5px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
            <span className="flex w-3.5 items-center justify-center">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={(event) =>
                  setSelected(event.target.checked ? new Set(items.map((item) => item.id)) : new Set())
                }
                className="size-3.5 cursor-pointer accent-[var(--accent)]"
                aria-label="Select all tickets on this page"
              />
            </span>
            <span className="w-16">Ref</span>
            <span className="flex-1">Ticket</span>
            <span className="hidden sm:inline">Due</span>
          </div>
          {items.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              href={`/tickets/${item.id}`}
              editable
              selectable
              selected={selected.has(item.id)}
              onSelect={(checked) => toggle(item.id, checked)}
            />
          ))}
        </div>
      )}

      <BulkAiDialog
        open={bulkAiOpen}
        ids={selectedItems.map((item) => item.id)}
        onClose={() => setBulkAiOpen(false)}
        onDone={() => setSelected(new Set())}
      />

      <VoiceMemoDialog open={voiceOpen} onClose={() => setVoiceOpen(false)} onDone={() => void query.refetch()} />

      <NewItemDialog
        open={creating}
        onClose={() => {
          setCreating(false);
          setPreset(null);
        }}
        defaultType="ticket"
        lockedType
        preset={preset}
      />
    </div>
  );
}
