'use client';

import { ArrowLeft, BookmarkPlus, CalendarDays, Check, Moon, Pencil, Repeat, RotateCcw, Trash2, Users } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as React from 'react';

import { AttachmentsSection } from '@/components/work/attachments-section';
import { CopilotCard } from '@/components/work/copilot-card';
import { CommentsSection } from '@/components/work/comments-section';
import { MentionText } from '@/components/work/mention-text';
import { MentionTextarea } from '@/components/work/mention-textarea';
import { TimeSection } from '@/components/work/time-section';
import { PriorityPill, SlaPill, StatusPill } from '@/components/work/pills';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Field, Select } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { useDeleteItem, useItem, usePeople, useUpdateItem } from '@/lib/queries';
import { apiFetch, ApiError } from '@/lib/api';
import {
  formatDate,
  formatMinutes,
  PRIORITY_META,
  statusMeta,
  TASK_STATUSES,
  TICKET_STATUSES,
  toInputDate,
} from '@/lib/format';
import type { ItemType, Priority } from '@/lib/types';
import { timeAgo } from '@/lib/utils';

export function ItemDetail({ itemId, type }: { itemId: string; type: ItemType }) {
  const router = useRouter();
  const toast = useToast();
  const { data, isLoading, error } = useItem(itemId);
  const update = useUpdateItem(itemId);
  const remove = useDeleteItem(itemId);
  const { data: peopleData } = usePeople();
  const team = (peopleData?.people ?? []).filter((person) => person.role !== 'client');

  const [editingTitle, setEditingTitle] = React.useState(false);
  const [titleDraft, setTitleDraft] = React.useState('');
  const [editingDescription, setEditingDescription] = React.useState(false);
  const [descriptionDraft, setDescriptionDraft] = React.useState('');
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [checkInput, setCheckInput] = React.useState('');
  const [repeatEvery, setRepeatEvery] = React.useState('');
  const [repeatUnit, setRepeatUnit] = React.useState<'day' | 'week' | 'month'>('week');
  const [repeatUntil, setRepeatUntil] = React.useState('');
  const [savingTemplate, setSavingTemplate] = React.useState(false);
  const [restoring, setRestoring] = React.useState<string | null>(null);
  const queryClient = useQueryClient();

  const listHref = type === 'ticket' ? '/tickets' : '/tasks';

  React.useEffect(() => {
    const repeat = data?.item.repeat;
    setRepeatEvery(repeat ? String(repeat.every) : '');
    setRepeatUnit(repeat?.unit ?? 'week');
    setRepeatUntil(repeat?.until ? repeat.until.slice(0, 10) : '');
  }, [data?.item.id, data?.item.repeat]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-7 w-2/3" />
        <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-[var(--radius)] border border-border bg-surface p-6 text-center shadow-soft">
        <p className="text-[14px] font-semibold">We could not open this item</p>
        <p className="mt-1 text-[13px] text-muted-foreground">
          {error instanceof ApiError ? error.message : 'It may have been deleted.'}
        </p>
        <Link href={listHref} className="mt-4 inline-block text-[13px] font-medium text-accent hover:underline">
          Back to the list
        </Link>
      </div>
    );
  }

  const { item, comments, attachments, time, activity } = data;
  const versions = data.versions ?? [];
  const statuses = item.type === 'ticket' ? TICKET_STATUSES : TASK_STATUSES;

  async function patch(values: Record<string, unknown>, message?: string) {
    try {
      await update.mutateAsync(values);
      if (message) toast.success(message);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'That change did not save. Try again.');
    }
  }

  async function saveTitle() {
    const next = titleDraft.trim();
    if (!next || next === item.title) {
      setEditingTitle(false);
      return;
    }
    await patch({ title: next }, 'Title updated.');
    setEditingTitle(false);
  }

  async function saveDescription() {
    await patch({ description: descriptionDraft.trim() || null }, 'Description saved.');
    setEditingDescription(false);
  }

  async function deleteItem() {
    try {
      await remove.mutateAsync();
      toast.success(`${item.reference} deleted.`);
      router.push(listHref);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not delete it.');
    }
  }

  async function addChecklistItem() {
    const text = checkInput.trim();
    if (!text) return;
    const next = [...(item.checklist ?? []), { id: Math.random().toString(16).slice(2, 10), text, done: false }];
    await patch({ checklist: next }, 'Checklist updated.');
    setCheckInput('');
  }

  async function toggleChecklist(id: string) {
    const next = (item.checklist ?? []).map((row) =>
      row.id === id ? { ...row, done: !row.done } : row,
    );
    await patch({ checklist: next });
  }

  async function removeChecklist(id: string) {
    const next = (item.checklist ?? []).filter((row) => row.id !== id);
    await patch({ checklist: next }, 'Checklist updated.');
  }

  async function saveRepeat(clear = false) {
    if (clear || !repeatEvery) {
      await patch({ repeat: null }, 'Repeat turned off.');
      return;
    }
    const every = Math.round(Number(repeatEvery));
    if (!Number.isFinite(every) || every < 1 || every > 365) {
      toast.error('Repeat every must be between 1 and 365.');
      return;
    }
    await patch(
      { repeat: { every, unit: repeatUnit, until: repeatUntil || null } },
      'Repeat saved.',
    );
  }

  async function restoreVersion(versionId: string) {
    setRestoring(versionId);
    try {
      await apiFetch(`/api/items/${item.id}/restore`, { method: 'POST', body: { versionId } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['item'] }),
        queryClient.invalidateQueries({ queryKey: ['items'] }),
      ]);
      toast.success('Earlier version restored.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not restore that version.');
    } finally {
      setRestoring(null);
    }
  }

  async function saveAsTemplate() {
    setSavingTemplate(true);
    try {
      await apiFetch('/api/templates', {
        method: 'POST',
        body: {
          name: item.title.slice(0, 100),
          kind: item.type,
          title: item.title,
          description: item.description,
          priority: item.priority,
          projectId: item.projectId,
          assigneeId: item.assigneeId,
          estimateMinutes: item.estimateMinutes ?? null,
          tags: item.tags,
          checklist: (item.checklist ?? []).map((row) => row.text),
        },
      });
      toast.success('Saved as a template. Pick it next time you create an item.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not save the template.');
    } finally {
      setSavingTemplate(false);
    }
  }

  return (
    <div className="space-y-5">
      <Link
        href={listHref}
        className="inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        {type === 'ticket' ? 'All tickets' : 'All tasks'}
      </Link>

      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11.5px] text-muted-foreground">{item.reference}</span>
          <StatusPill status={item.status} />
          <PriorityPill priority={item.priority} />
          <SlaPill sla={item.sla} status={item.status} />
          {item.repeat ? (
            <span className="flex items-center gap-1 rounded-full bg-surface-muted px-2 py-0.5 text-[10.5px] font-medium text-muted-foreground">
              <Repeat className="size-3" aria-hidden />
              Repeats every {item.repeat.every} {item.repeat.unit}
            </span>
          ) : null}
          {item.fromPortal ? (
            <span className="rounded-full bg-info-soft px-2 py-0.5 text-[10.5px] font-medium text-info">
              From the client portal
            </span>
          ) : null}
          {item.approvedAt ? (
            <span className="flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-[10.5px] font-medium text-success">
              <Check className="size-3" aria-hidden />
              Approved
            </span>
          ) : null}
        </div>

        {editingTitle ? (
          <div className="flex items-center gap-2">
            <Input
              value={titleDraft}
              onChange={(event) => setTitleDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void saveTitle();
                if (event.key === 'Escape') setEditingTitle(false);
              }}
              autoFocus
              className="h-9"
            />
            <Button size="sm" onClick={() => void saveTitle()} loading={update.isPending}>
              Save
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditingTitle(false)}>
              Cancel
            </Button>
          </div>
        ) : (
          <div className="flex items-start gap-2">
            <h1 className="text-[21px] font-semibold leading-7 tracking-[-0.025em]">{item.title}</h1>
            <button
              type="button"
              onClick={() => {
                setTitleDraft(item.title);
                setEditingTitle(true);
              }}
              className="mt-1 rounded-[6px] p-1 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
              aria-label="Rename"
            >
              <Pencil className="size-3.5" />
            </button>
          </div>
        )}
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_270px]">
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Description</CardTitle>
              {!editingDescription ? (
                <button
                  type="button"
                  onClick={() => {
                    setDescriptionDraft(item.description ?? '');
                    setEditingDescription(true);
                  }}
                  className="text-[12px] font-medium text-accent hover:underline"
                >
                  {item.description ? 'Edit' : 'Add'}
                </button>
              ) : null}
            </CardHeader>
            <CardContent>
              {editingDescription ? (
                <div className="space-y-2">
                  <MentionTextarea
                    value={descriptionDraft}
                    onChange={setDescriptionDraft}
                    className="min-h-32"
                    autoFocus
                  />
                  <div className="flex items-center gap-2">
                    <Button size="sm" onClick={() => void saveDescription()} loading={update.isPending}>
                      Save
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditingDescription(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : item.description ? (
                <p className="whitespace-pre-wrap break-words text-[13px] leading-6 text-foreground-soft">
                  <MentionText text={item.description} people={team} />
                </p>
              ) : (
                <p className="text-[12.5px] text-muted-foreground">
                  No description yet. Add what done looks like, so nobody has to ask.
                </p>
              )}
            </CardContent>
          </Card>

          <CopilotCard item={item} />

          <Card>
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle>
                  Checklist{' '}
                  {(item.checklist?.length ?? 0) > 0 ? (
                    <span className="ml-1 text-[11.5px] font-normal text-muted-foreground">
                      {(item.checklist ?? []).filter((row) => row.done).length}/{(item.checklist ?? []).length} done
                    </span>
                  ) : null}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5">
                {(item.checklist ?? []).length === 0 ? (
                  <p className="text-[12.5px] text-muted-foreground">
                    Break the work into small steps. Tick them off as you go.
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {(item.checklist ?? []).map((row) => (
                      <li key={row.id} className="group flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={row.done}
                          onChange={() => void toggleChecklist(row.id)}
                          className="size-3.5 accent-[var(--accent)]"
                          aria-label={`Mark "${row.text}" as ${row.done ? 'not done' : 'done'}`}
                        />
                        <span className={row.done ? 'flex-1 text-[12.5px] text-muted-foreground line-through' : 'flex-1 text-[12.5px]'}>
                          <MentionText text={row.text} people={team} />
                        </span>
                        <button
                          type="button"
                          onClick={() => void removeChecklist(row.id)}
                          className="rounded p-1 text-muted-foreground opacity-0 hover:text-danger group-hover:opacity-100"
                          aria-label="Remove checklist step"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex flex-1 items-center gap-2 pt-1">
                  <div className="min-w-0 flex-1">
                    <MentionTextarea
                      value={checkInput}
                      onChange={setCheckInput}
                      onSubmit={() => void addChecklistItem()}
                      singleLine
                      placeholder="Add a step…"
                      className="h-8 py-1.5"
                    />
                  </div>
                  <Button size="sm" variant="secondary" disabled={!checkInput.trim()} onClick={() => void addChecklistItem()}>
                    Add
                  </Button>
                </div>
              </CardContent>
            </Card>

          <AttachmentsSection itemId={itemId} attachments={attachments} />

          <CommentsSection itemId={itemId} comments={comments} />

          {item.type === 'task' ? (
            <TimeSection itemId={itemId} entries={time.entries} minutes={time.minutes} />
          ) : null}
        </div>

        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Field label="Status" htmlFor="status">
                <Select
                  id="status"
                  value={item.status}
                  onChange={(event) => void patch({ status: event.target.value }, 'Status changed.')}
                >
                  {statuses.map((status) => (
                    <option key={status} value={status}>
                      {statusMeta(status).label}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Priority" htmlFor="priority">
                <Select
                  id="priority"
                  value={item.priority}
                  onChange={(event) =>
                    void patch({ priority: event.target.value as Priority }, 'Priority changed.')
                  }
                >
                  {Object.entries(PRIORITY_META).map(([value, meta]) => (
                    <option key={value} value={value}>
                      {meta.label}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Assignee" htmlFor="assignee">
                <Select
                  id="assignee"
                  value={item.assigneeId ?? ''}
                  onChange={(event) =>
                    void patch({ assigneeId: event.target.value || null }, 'Assignee changed.')
                  }
                >
                  <option value="">Nobody yet</option>
                  {(peopleData?.people ?? []).map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Due date" htmlFor="due">
                <Input
                  id="due"
                  type="date"
                  value={toInputDate(item.dueDate)}
                  onChange={(event) => void patch({ dueDate: event.target.value || null }, 'Due date changed.')}
                />
              </Field>

              <Field label="Snooze until" htmlFor="snooze">
                <div className="flex items-center gap-1.5">
                  <Input
                    id="snooze"
                    type="date"
                    value={toInputDate(item.snoozeUntil ?? null)}
                    onChange={(event) =>
                      void patch(
                        {
                          snoozeUntil: event.target.value
                            ? new Date(`${event.target.value}T09:00:00`).toISOString()
                            : null,
                        },
                        event.target.value ? 'Snoozed. It stays hidden from lists until then.' : 'Snooze cleared.',
                      )
                    }
                  />
                  {item.snoozeUntil ? (
                    <button
                      type="button"
                      onClick={() => void patch({ snoozeUntil: null }, 'Snooze cleared.')}
                      className="shrink-0 rounded p-1.5 text-muted-foreground hover:text-foreground"
                      aria-label="Clear snooze"
                      title="Clear snooze"
                    >
                      <Moon className="size-3.5" aria-hidden />
                    </button>
                  ) : null}
                </div>
              </Field>

              <Field label="Estimate (minutes)" htmlFor="estimate">
                <Input
                  id="estimate"
                  type="number"
                  min={0}
                  value={item.estimateMinutes ?? ''}
                  placeholder="60"
                  onChange={(event) =>
                    void patch(
                      { estimateMinutes: event.target.value === '' ? null : Number(event.target.value) },
                      'Estimate saved.',
                    )
                  }
                />
              </Field>

              {item.sla ? (
                <div className="space-y-1 rounded-[8px] border border-border bg-surface-muted/40 px-2.5 py-2 text-[11.5px]">
                  <p className="font-medium text-foreground-soft">SLA clocks</p>
                  <p className="text-muted-foreground">
                    First response: {new Date(item.sla.responseDueAt).toLocaleString()}
                    {item.sla.firstResponseAt ? ' · answered' : item.sla.responseBreached ? ' · breached' : ''}
                  </p>
                  <p className="text-muted-foreground">
                    Resolve: {new Date(item.sla.resolveDueAt).toLocaleString()}
                    {item.sla.pausedAt ? ' · paused (waiting on client)' : ''}
                  </p>
                </div>
              ) : null}

              <div className="space-y-1.5 border-t border-border pt-3">
                <p className="flex items-center gap-1.5 text-[12px] font-medium">
                  <Repeat className="size-3.5 text-muted-foreground" aria-hidden />
                  Repeat
                </p>
                <div className="flex items-center gap-1.5">
                  <span className="text-[12px] text-muted-foreground">Every</span>
                  <Input
                    value={repeatEvery}
                    onChange={(event) => setRepeatEvery(event.target.value)}
                    inputMode="numeric"
                    placeholder="1"
                    className="h-8 w-14"
                    aria-label="Repeat every number"
                  />
                  <Select
                    value={repeatUnit}
                    onChange={(event) => setRepeatUnit(event.target.value as 'day' | 'week' | 'month')}
                    className="h-8"
                    aria-label="Repeat unit"
                  >
                    <option value="day">day(s)</option>
                    <option value="week">week(s)</option>
                    <option value="month">month(s)</option>
                  </Select>
                </div>
                <Input
                  type="date"
                  value={repeatUntil}
                  onChange={(event) => setRepeatUntil(event.target.value)}
                  className="h-8"
                  aria-label="Repeat until"
                  title="Optional end date"
                />
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="secondary" className="h-7" onClick={() => void saveRepeat(false)}>
                    Save repeat
                  </Button>
                  {item.repeat ? (
                    <button
                      type="button"
                      onClick={() => void saveRepeat(true)}
                      className="text-[11.5px] text-muted-foreground hover:text-danger"
                    >
                      Turn off
                    </button>
                  ) : null}
                </div>
                {item.repeat ? (
                  <p className="text-[11px] text-muted-foreground">
                    Next copy: {formatDate(item.repeat.nextAt)}
                  </p>
                ) : null}
              </div>

              <button
                type="button"
                disabled={savingTemplate}
                onClick={() => void saveAsTemplate()}
                className="flex w-full items-center justify-center gap-1.5 rounded-[8px] border border-border px-3 py-1.5 text-[12px] text-muted-foreground transition-colors hover:border-accent/40 hover:bg-accent-soft hover:text-accent disabled:opacity-50"
              >
                <BookmarkPlus className="size-3.5" aria-hidden />
                Save as template
              </button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Where it lives</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-[12.5px]">
              <DetailLine label="Project">
                {item.project ? (
                  <Link href={`/projects/${item.project.id}`} className="text-accent hover:underline">
                    {item.project.name}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">No project</span>
                )}
              </DetailLine>
              <DetailLine label="Client">
                {item.client ? (
                  <Link href={`/clients/${item.client.id}`} className="text-accent hover:underline">
                    {item.client.name}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">No client</span>
                )}
              </DetailLine>
              <DetailLine label="Created">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <CalendarDays className="size-3" aria-hidden />
                  {formatDate(item.createdAt)}
                </span>
              </DetailLine>
              {item.createdByName ? (
                <DetailLine label="Raised by">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Users className="size-3" aria-hidden />
                    {item.createdByName}
                  </span>
                </DetailLine>
              ) : null}
              <DetailLine label="Logged">
                <span className="tabular text-muted-foreground">{formatMinutes(time.minutes)}</span>
              </DetailLine>
              {item.estimateMinutes != null ? (
                <DetailLine label="Estimate">
                  <span className="tabular text-muted-foreground">{formatMinutes(item.estimateMinutes)}</span>
                </DetailLine>
              ) : null}
              {item.feedback ? (
                <DetailLine label="Client rating">
                  <span className="text-warning">{item.feedback.rating}/5</span>
                </DetailLine>
              ) : null}
            </CardContent>
          </Card>

          {versions.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Earlier versions</CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="space-y-2.5">
                  {versions.slice(0, 8).map((version) => (
                    <li key={version.id} className="rounded-[8px] border border-border bg-surface-muted/30 p-2 text-[11.5px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate text-foreground-soft">
                          <span className="font-medium">{version.by}</span> changed {version.fields.join(', ')}
                        </span>
                        <button
                          type="button"
                          disabled={restoring === version.id}
                          onClick={() => void restoreVersion(version.id)}
                          className="flex shrink-0 items-center gap-1 rounded-[6px] border border-border bg-surface px-1.5 py-0.5 text-[11px] text-foreground-soft hover:border-accent/50 hover:text-accent disabled:opacity-50"
                        >
                          <RotateCcw className="size-3" aria-hidden />
                          {restoring === version.id ? 'Restoring…' : 'Restore'}
                        </button>
                      </div>
                      <span className="mt-0.5 block text-[10.5px] text-muted-foreground">{timeAgo(version.at)}</span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          ) : null}

          {activity.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>History</CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="space-y-2.5">
                  {activity.map((row) => (
                    <li key={row.id} className="flex gap-2 text-[12px] leading-5">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-border-strong" aria-hidden />
                      <span className="min-w-0 flex-1 text-muted-foreground">
                        <span className="text-foreground-soft">{row.actorName}</span> {row.verb}
                        <span className="block text-[11px]">{timeAgo(row.createdAt)}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          ) : null}

          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-[8px] border border-border px-3 py-2 text-[12.5px] text-muted-foreground transition-colors hover:border-danger/40 hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 className="size-3.5" aria-hidden />
            Delete this {item.type}
          </button>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void deleteItem()}
        title={`Delete ${item.reference}?`}
        description={`"${item.title}" and its comments, files and time will be removed. This cannot be undone.`}
        confirmLabel="Delete it"
        loading={remove.isPending}
      />
    </div>
  );
}

function DetailLine({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="min-w-0 truncate text-right">{children}</span>
    </div>
  );
}
