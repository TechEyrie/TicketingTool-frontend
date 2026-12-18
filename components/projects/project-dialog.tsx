'use client';

import * as React from 'react';

import { useClients, useCreateProject, usePeople, useUpdateProject } from '@/lib/queries';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Select, Textarea } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api';
import type { Project } from '@/lib/types';
import { toInputDate } from '@/lib/format';

export function ProjectDialog({
  open,
  onClose,
  project,
  defaultClientId,
}: {
  open: boolean;
  onClose: () => void;
  project?: Project | null;
  defaultClientId?: string;
}) {
  const toast = useToast();
  const { data: clientData } = useClients();
  const { data: peopleData } = usePeople();
  const create = useCreateProject();
  const update = useUpdateProject(project?.id ?? '');
  const editing = Boolean(project);

  const [form, setForm] = React.useState({
    name: '',
    summary: '',
    clientId: '',
    leadId: '',
    status: 'active',
    startDate: '',
    dueDate: '',
  });
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setError(null);
    setForm({
      name: project?.name ?? '',
      summary: project?.summary ?? '',
      clientId: project?.clientId ?? defaultClientId ?? '',
      leadId: project?.leadId ?? '',
      status: project?.status ?? 'active',
      startDate: toInputDate(project?.startDate ?? null),
      dueDate: toInputDate(project?.dueDate ?? null),
    });
  }, [open, project, defaultClientId]);

  async function submit(event?: React.FormEvent) {
    event?.preventDefault();
    if (!form.name.trim()) {
      setError('A project needs a name.');
      return;
    }

    const body = {
      name: form.name.trim(),
      summary: form.summary.trim() || undefined,
      clientId: form.clientId || undefined,
      leadId: form.leadId || undefined,
      status: form.status,
      startDate: form.startDate || undefined,
      dueDate: form.dueDate || undefined,
    };

    try {
      if (editing) {
        await update.mutateAsync(body);
        toast.success('Project updated.');
      } else {
        await create.mutateAsync(body);
        toast.success(`${body.name} created. Add its deliverables next.`);
      }
      onClose();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'We could not save it. Try again.');
    }
  }

  const clients = (clientData?.clients ?? []).filter((client) => !client.archivedAt);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editing ? `Edit ${project?.name}` : 'New project'}
      description="A project holds the deliverables, the tasks and one client."
      size="md"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" loading={create.isPending || update.isPending} onClick={() => void submit()}>
            {editing ? 'Save changes' : 'Create project'}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-3.5" noValidate>
        <Field label="Project name" htmlFor="project-name" error={error}>
          <Input
            id="project-name"
            value={form.name}
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            invalid={Boolean(error)}
            placeholder="Northwind website"
            autoFocus
          />
        </Field>

        <Field label="Summary" htmlFor="project-summary" hint="One or two lines. What is this project for?">
          <Textarea
            id="project-summary"
            value={form.summary}
            onChange={(event) => setForm((current) => ({ ...current, summary: event.target.value }))}
            className="min-h-20"
            placeholder="New site with menu, story and online ordering."
          />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Client" htmlFor="project-client">
            <Select
              id="project-client"
              value={form.clientId}
              onChange={(event) => setForm((current) => ({ ...current, clientId: event.target.value }))}
            >
              <option value="">Internal, no client</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Lead" htmlFor="project-lead">
            <Select
              id="project-lead"
              value={form.leadId}
              onChange={(event) => setForm((current) => ({ ...current, leadId: event.target.value }))}
            >
              <option value="">Nobody yet</option>
              {(peopleData?.people ?? []).map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Status" htmlFor="project-status">
            <Select
              id="project-status"
              value={form.status}
              onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}
            >
              <option value="planning">Planning</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="done">Done</option>
            </Select>
          </Field>

          <div className="grid grid-cols-2 gap-2">
            <Field label="Start" htmlFor="project-start">
              <Input
                id="project-start"
                type="date"
                value={form.startDate}
                onChange={(event) => setForm((current) => ({ ...current, startDate: event.target.value }))}
              />
            </Field>
            <Field label="Due" htmlFor="project-due">
              <Input
                id="project-due"
                type="date"
                value={form.dueDate}
                onChange={(event) => setForm((current) => ({ ...current, dueDate: event.target.value }))}
              />
            </Field>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
