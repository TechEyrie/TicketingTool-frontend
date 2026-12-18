'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Download, ListChecks, Plus, Sparkles, X } from 'lucide-react';
import * as React from 'react';

import { BulkAiDialog } from '@/components/work/bulk-ai-dialog';
import { NewItemDialog } from '@/components/work/new-item-dialog';
import { QuickAdd } from '@/components/work/quick-add';
import { ItemFilters, type FeedFilter } from '@/components/work/item-filters';
import { ItemRow } from '@/components/work/item-row';
import { SavedViews } from '@/components/work/saved-views';
import { TaskBoard } from '@/components/work/task-board';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Select } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/toast';
import { Tooltip } from '@/components/ui/tooltip';
import { apiFetch, ApiError, downloadCsv } from '@/lib/api';
import { NEW_ITEM_EVENT } from '@/lib/assistant-events';
import { PRIORITY_META, TASK_STATUSES, statusMeta } from '@/lib/format';
import type { QuickAddPreset } from '@/lib/quick-add';
import { invalidateWork, useItems, usePeople, useProjects } from '@/lib/queries';

export default function TasksPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [view, setView] = React.useState<'list' | 'board'>('list');
  const [filter, setFilter] = React.useState<FeedFilter>({});
  const [creating, setCreating] = React.useState(false);
  // Set when the person clicks a board column. Empty means: no column chosen.
  const [createStatus, setCreateStatus] = React.useState<string | undefined>(undefined);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = React.useState(false);
  const [bulkAiOpen, setBulkAiOpen] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);
  const [preset, setPreset] = React.useState<QuickAddPreset | null>(null);
  const { data: projectData } = useProjects();
  const { data: peopleData } = usePeople();

  function openCreate(status?: string) {
    setPreset(null);
    setCreateStatus(status);
    setCreating(true);
  }

  // The command palette can open the form from this page too.
  React.useEffect(() => {
    function onNewItem(event: Event) {
      const detail = (event as CustomEvent<{ type?: string }>).detail;
      if (detail?.type === 'task') openCreate();
    }
    window.addEventListener(NEW_ITEM_EVENT, onNewItem);
    return () => window.removeEventListener(NEW_ITEM_EVENT, onNewItem);
  }, []);

  // The topbar "New" button and the overview links use query values.
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('new') === '1') setCreating(true);
    if (params.get('assignee') === 'me') setFilter((current) => ({ ...current, assigneeId: 'me' }));
    if (params.get('unassigned') === '1') setFilter((current) => ({ ...current, unassigned: true }));
    if (params.get('overdue') === '1') setFilter((current) => ({ ...current, overdue: true }));
    if (params.get('projectId')) setFilter((current) => ({ ...current, projectId: params.get('projectId') ?? undefined }));
  }, []);

  // A new filter or view starts with nothing selected.
  React.useEffect(() => {
    setSelected(new Set());
  }, [filter, view]);

  const query = useItems({
    type: 'task',
    status: filter.status ? [filter.status] : undefined,
    assigneeId: filter.assigneeId,
    priority: filter.priority,
    projectId: filter.projectId,
    q: filter.q,
    overdue: filter.overdue,
    unassigned: filter.unassigned,
    sla: filter.sla,
    sort: view === 'board' ? 'recent' : 'due',
  });

  const items = query.data?.items ?? [];
  const open = items.filter((item) => item.status !== 'done').length;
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

  /** Puts the old values back one row at a time with the normal PATCH route. */
  async function undoBulk(previous: Array<{ id: string } & Record<string, unknown>>) {
    try {
      for (const entry of previous) {
        const { id, ...fields } = entry;
        await apiFetch(`/api/items/${id}`, { method: 'PATCH', body: fields });
      }
      await invalidateWork(queryClient);
      toast.success('Bulk change undone.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not undo all of it. Refresh to see the list.');
    }
  }

  async function bulk(patch: Record<string, unknown>) {
    const chosen = selectedItems;
    const ids = chosen.map((item) => item.id);
    if (ids.length === 0) return;
    // Keep the old values of the fields this change touches.
    const previous = chosen.map((item) => {
      const row: { id: string } & Record<string, unknown> = { id: item.id };
      const source = item as unknown as Record<string, unknown>;
      for (const key of Object.keys(patch)) row[key] = source[key] ?? null;
      return row;
    });
    setBulkBusy(true);
    try {
      const result = await apiFetch<{ updated: number }>('/api/items/bulk', {
        method: 'PATCH',
        body: { ids, ...patch },
      });
      setSelected(new Set());
      await invalidateWork(queryClient);
      toast.success(`${result.updated} task${result.updated === 1 ? '' : 's'} updated.`, {
        label: 'Undo',
        onClick: () => void undoBulk(previous),
      });
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'That change did not save. Try again.');
    } finally {
      setBulkBusy(false);
    }
  }

  async function exportCsv() {
    setExporting(true);
    try {
      await downloadCsv('/api/export/items.csv', {
        type: 'task',
        status: filter.status,
        assigneeId: filter.assigneeId,
        priority: filter.priority,
        projectId: filter.projectId,
        q: filter.q,
        overdue: filter.overdue ? 'true' : undefined,
        unassigned: filter.unassigned ? 'true' : undefined,
      });
      toast.success('Export ready. Check your downloads.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'The export did not start. Try again.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold tracking-[-0.02em]">Tasks</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {query.data ? `${open} open of ${items.length} in this view` : 'Loading your work…'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Tabs
            value={view}
            onChange={setView}
            options={[
              { value: 'list', label: 'List' },
              { value: 'board', label: 'Board' },
            ]}
          />
          <Button size="sm" onClick={() => openCreate()}>
            <Plus className="size-3.5" aria-hidden />
            New task
          </Button>
        </div>
      </header>

      <div className="rounded-[10px] border border-border bg-surface px-3 py-2.5 shadow-soft">
        <QuickAdd
          type="task"
          onParsed={(next) => {
            setPreset(next);
            setCreateStatus(undefined);
            setCreating(true);
          }}
        />
      </div>

      <ItemFilters
        filter={filter}
        onChange={setFilter}
        statuses={TASK_STATUSES.map((status) => ({ value: status, label: statusMeta(status).label }))}
        projects={projectData?.projects.map((project) => ({ id: project.id, name: project.name }))}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <SavedViews filter={filter} onApply={setFilter} />
        <Tooltip label="Download the tasks in this view as a CSV file. It uses the same filters as the list.">
          <Button size="sm" variant="secondary" className="h-8" loading={exporting} onClick={() => void exportCsv()}>
            {exporting ? null : <Download className="size-3.5" aria-hidden />}
            Export CSV
          </Button>
        </Tooltip>
      </div>

      {query.isLoading ? (
        <div className="space-y-2 rounded-[var(--radius)] border border-border bg-surface p-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      ) : query.isError ? (
        <div className="rounded-[var(--radius)] border border-border bg-surface p-6 text-center">
          <p className="text-[13.5px] font-medium">We could not load the tasks</p>
          <p className="mt-1 text-[12.5px] text-muted-foreground">
            {query.error instanceof Error ? query.error.message : 'Try again in a moment.'}
          </p>
          <Button size="sm" variant="secondary" className="mt-3" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title={filter.q || filter.status || filter.assigneeId || filter.overdue ? 'Nothing matches these filters' : 'No tasks yet'}
          description={
            filter.q || filter.status || filter.assigneeId || filter.overdue
              ? 'Clear a filter, or search for other words.'
              : 'A task is one piece of work. Put it in a project so it counts towards a deliverable.'
          }
          action={
            filter.q || filter.status || filter.assigneeId || filter.overdue ? (
              <Button size="sm" variant="secondary" onClick={() => setFilter({})}>
                Clear filters
              </Button>
            ) : (
              <Button size="sm" onClick={() => openCreate()}>
                Create the first task
              </Button>
            )
          }
        />
      ) : view === 'board' ? (
        <TaskBoard items={items} onNewTask={(status) => openCreate(status)} />
      ) : (
        <div className="space-y-2">
          {selected.size > 0 ? (
            <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-accent/30 bg-accent-soft/40 px-3 py-2">
              <span className="text-[12.5px] font-medium text-foreground">
                {selected.size} selected
              </span>
              <Select
                value=""
                disabled={bulkBusy}
                onChange={(event) => {
                  if (event.target.value) void bulk({ status: event.target.value });
                }}
                className="h-8 w-36 bg-surface text-[12px]"
                aria-label="Move selected tasks to a status"
              >
                <option value="">Move to…</option>
                {TASK_STATUSES.map((status) => (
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
                aria-label="Assign selected tasks to a person"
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
                aria-label="Set the priority of selected tasks"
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

          <div className="overflow-hidden rounded-[var(--radius)] border border-border bg-surface shadow-soft">
            <div className="flex items-center gap-3 border-b border-border bg-surface-muted/40 px-3 py-1.5 text-[10.5px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
              <span className="flex w-3.5 items-center justify-center">
                <Tooltip label={allSelected ? 'Unselect all rows' : 'Select all rows for bulk actions'}>
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={(event) =>
                      setSelected(event.target.checked ? new Set(items.map((item) => item.id)) : new Set())
                    }
                    className="size-3.5 cursor-pointer accent-[var(--accent)]"
                    aria-label="Select all tasks on this page"
                  />
                </Tooltip>
              </span>
              <span className="w-16">Ref</span>
              <span className="flex-1">Task</span>
              <span className="hidden sm:inline">Due</span>
            </div>
            {items.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                href={`/tasks/${item.id}`}
                selectable
                editable
                selected={selected.has(item.id)}
                onSelect={(checked) => toggle(item.id, checked)}
              />
            ))}
          </div>
        </div>
      )}

      <BulkAiDialog
        open={bulkAiOpen}
        ids={selectedItems.map((item) => item.id)}
        onClose={() => setBulkAiOpen(false)}
        onDone={() => setSelected(new Set())}
      />

      <NewItemDialog
        open={creating}
        onClose={() => {
          setCreating(false);
          setCreateStatus(undefined);
          setPreset(null);
        }}
        defaultType="task"
        lockedType
        defaultStatus={createStatus}
        preset={preset}
      />
    </div>
  );
}
