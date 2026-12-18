'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarDays, Check, Download, Pencil, Plus, Trash2, User } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import * as React from 'react';

import { ProjectDialog } from '@/components/projects/project-dialog';
import { NewItemDialog } from '@/components/work/new-item-dialog';
import { ItemRow } from '@/components/work/item-row';
import { DeliverableStatusPill, ProjectStatusPill } from '@/components/work/pills';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Field, Select } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import {
  useCreateDeliverable,
  useProject,
  useUpdateDeliverable,
  useUpdateProject,
} from '@/lib/queries';
import { apiFetch, ApiError, downloadCsv } from '@/lib/api';
import { DELIVERABLE_STATUS_META, formatDate } from '@/lib/format';

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useProject(id);
  const updateProject = useUpdateProject(id);
  const createDeliverable = useCreateDeliverable(id);
  const updateDeliverable = useUpdateDeliverable(id);

  const [editing, setEditing] = React.useState(false);
  const [creatingItem, setCreatingItem] = React.useState(false);
  const [addingDeliverable, setAddingDeliverable] = React.useState(false);
  const [deliverableTitle, setDeliverableTitle] = React.useState('');
  const [deliverableDue, setDeliverableDue] = React.useState('');
  const [removing, setRemoving] = React.useState<{ id: string; title: string } | null>(null);
  const [exporting, setExporting] = React.useState(false);

  async function exportCsv() {
    setExporting(true);
    try {
      await downloadCsv('/api/export/items.csv', { projectId: id });
      toast.success('Export ready. Check your downloads.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'The export did not start. Try again.');
    } finally {
      setExporting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-[var(--radius)] border border-border bg-surface p-6 text-center">
        <p className="text-[14px] font-semibold">We could not open this project</p>
        <Link href="/projects" className="mt-3 inline-block text-[13px] font-medium text-accent hover:underline">
          Back to projects
        </Link>
      </div>
    );
  }

  const { project, deliverables, items } = data;
  const done = deliverables.filter((deliverable) => deliverable.status === 'done').length;

  async function addDeliverable(event: React.FormEvent) {
    event.preventDefault();
    if (!deliverableTitle.trim()) {
      toast.error('Give the deliverable a name.');
      return;
    }
    try {
      await createDeliverable.mutateAsync({
        title: deliverableTitle.trim(),
        dueDate: deliverableDue || undefined,
      });
      setDeliverableTitle('');
      setDeliverableDue('');
      setAddingDeliverable(false);
      toast.success('Deliverable added.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not add it.');
    }
  }

  async function removeDeliverable() {
    if (!removing) return;
    try {
      await apiFetch(`/api/deliverables/${removing.id}`, { method: 'DELETE' });
      await queryClient.invalidateQueries({ queryKey: ['project'] });
      toast.success('Deliverable removed. Its tasks stay in the project.');
      setRemoving(null);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not remove it.');
    }
  }

  return (
    <div className="space-y-5">
      <Link
        href="/projects"
        className="inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        All projects
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[21px] font-semibold tracking-[-0.025em]">{project.name}</h1>
            <ProjectStatusPill status={project.status} />
          </div>
          <p className="mt-1 text-[13px] text-muted-foreground">
            {project.client ? (
              <Link href={`/clients/${project.client.id}`} className="text-accent hover:underline">
                {project.client.name}
              </Link>
            ) : (
              'Internal project'
            )}
            {project.dueDate ? ` · due ${formatDate(project.dueDate)}` : ''}
            {project.lead ? ` · led by ${project.lead.name}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={project.status}
            onChange={(event) =>
              void updateProject
                .mutateAsync({ status: event.target.value })
                .then(() => toast.success('Project status changed.'))
                .catch(() => toast.error('That change did not save.'))
            }
            className="h-8 w-28 text-[12.5px]"
            aria-label="Project status"
          >
            <option value="planning">Planning</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="done">Done</option>
          </Select>
          <Button size="sm" variant="secondary" loading={exporting} onClick={() => void exportCsv()}>
            {exporting ? null : <Download className="size-3.5" aria-hidden />}
            Export CSV
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
            <Pencil className="size-3.5" aria-hidden />
            Edit
          </Button>
          <Button size="sm" onClick={() => setCreatingItem(true)}>
            <Plus className="size-3.5" aria-hidden />
            New task
          </Button>
        </div>
      </header>

      {project.summary ? (
        <p className="max-w-3xl text-[13px] leading-6 text-foreground-soft">{project.summary}</p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>
                Deliverables
                <span className="ml-1.5 text-[12px] font-normal text-muted-foreground">
                  {done}/{deliverables.length} done
                </span>
              </CardTitle>
              <button
                type="button"
                onClick={() => setAddingDeliverable((value) => !value)}
                className="flex items-center gap-1 text-[12px] font-medium text-accent hover:underline"
              >
                <Plus className="size-3" aria-hidden />
                Add
              </button>
            </CardHeader>
            <CardContent className="space-y-2">
              {addingDeliverable ? (
                <form onSubmit={addDeliverable} className="flex flex-wrap items-end gap-2 rounded-[8px] bg-surface-muted/50 p-2">
                  <label className="min-w-40 flex-1">
                    <span className="mb-1 block text-[11px] text-muted-foreground">What is delivered?</span>
                    <Input
                      value={deliverableTitle}
                      onChange={(event) => setDeliverableTitle(event.target.value)}
                      placeholder="Home page design"
                      className="h-8"
                      autoFocus
                    />
                  </label>
                  <label>
                    <span className="mb-1 block text-[11px] text-muted-foreground">Due</span>
                    <Input
                      type="date"
                      value={deliverableDue}
                      onChange={(event) => setDeliverableDue(event.target.value)}
                      className="h-8 w-36"
                    />
                  </label>
                  <Button type="submit" size="sm" loading={createDeliverable.isPending}>
                    Add
                  </Button>
                </form>
              ) : null}

              {deliverables.length === 0 ? (
                <p className="py-4 text-center text-[12.5px] leading-5 text-muted-foreground">
                  No deliverables yet. A deliverable is what the client actually receives.
                </p>
              ) : (
                <ul className="divide-y divide-border/70">
                  {deliverables.map((deliverable) => (
                    <li key={deliverable.id} className="group flex items-center gap-3 py-2">
                      <span
                        className={
                          deliverable.status === 'done'
                            ? 'flex size-4 shrink-0 items-center justify-center rounded-full bg-success-soft text-success'
                            : 'flex size-4 shrink-0 items-center justify-center rounded-full border border-border-strong text-transparent'
                        }
                        aria-hidden
                      >
                        <Check className="size-2.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px]">{deliverable.title}</span>
                        {deliverable.dueDate ? (
                          <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                            <CalendarDays className="size-2.5" aria-hidden />
                            {formatDate(deliverable.dueDate)}
                          </span>
                        ) : null}
                      </span>
                      <Select
                        value={deliverable.status}
                        onChange={(event) =>
                          void updateDeliverable.mutateAsync({
                            id: deliverable.id,
                            status: event.target.value,
                          })
                        }
                        className="h-7 w-28 text-[11.5px]"
                        aria-label={`Status of ${deliverable.title}`}
                      >
                        {Object.entries(DELIVERABLE_STATUS_META).map(([value, meta]) => (
                          <option key={value} value={value}>
                            {meta.label}
                          </option>
                        ))}
                      </Select>
                      <button
                        type="button"
                        onClick={() => setRemoving({ id: deliverable.id, title: deliverable.title })}
                        className="rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
                        aria-label={`Remove ${deliverable.title}`}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Tasks and tickets</CardTitle>
              <span className="text-[11.5px] text-muted-foreground">{items.length} item(s)</span>
            </CardHeader>
            <CardContent className="p-0 sm:p-0">
              {items.length === 0 ? (
                <p className="px-4 py-6 text-center text-[12.5px] text-muted-foreground">
                  Nothing yet. Add the first task for this project.
                </p>
              ) : (
                <div>
                  {items.map((item) => (
                    <ItemRow
                      key={item.id}
                      item={item}
                      href={`/${item.type === 'ticket' ? 'tickets' : 'tasks'}/${item.id}`}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-[12.5px]">
              <Row label="Client">
                {project.client ? (
                  <Link href={`/clients/${project.client.id}`} className="text-accent hover:underline">
                    {project.client.name}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">Internal</span>
                )}
              </Row>
              <Row label="Lead">
                {project.lead ? (
                  <span className="flex items-center gap-1.5">
                    <Avatar name={project.lead.name} src={project.lead.avatarUrl} size="xs" />
                    {project.lead.name}
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <User className="size-3" aria-hidden />
                    Nobody
                  </span>
                )}
              </Row>
              <Row label="Start">
                <span className="text-muted-foreground">{project.startDate ? formatDate(project.startDate) : 'Not set'}</span>
              </Row>
              <Row label="Due">
                <span className="text-muted-foreground">{project.dueDate ? formatDate(project.dueDate) : 'Not set'}</span>
              </Row>
              <Row label="Created">
                <span className="text-muted-foreground">{formatDate(project.createdAt)}</span>
              </Row>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Deliverable status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5">
              {Object.entries(DELIVERABLE_STATUS_META).map(([status, meta]) => {
                const count = deliverables.filter((deliverable) => deliverable.status === status).length;
                return (
                  <div key={status} className="flex items-center justify-between text-[12.5px]">
                    <DeliverableStatusPill status={status} />
                    <span className="tabular text-muted-foreground">{count}</span>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </aside>
      </div>

      <ProjectDialog open={editing} onClose={() => setEditing(false)} project={project} />
      <NewItemDialog
        open={creatingItem}
        onClose={() => setCreatingItem(false)}
        defaultType="task"
        lockedType
        defaultProjectId={project.id}
      />
      <ConfirmDialog
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        onConfirm={() => void removeDeliverable()}
        title="Remove this deliverable?"
        description={`"${removing?.title ?? ''}" will be removed. Its tasks stay in the project.`}
        confirmLabel="Remove it"
      />
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="min-w-0 truncate text-right">{children}</span>
    </div>
  );
}
