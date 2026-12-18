'use client';

import { Sparkles, X } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';

import { usePeople, useProjects, useCreateItem, useTemplates } from '@/lib/queries';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Select, Textarea } from '@/components/ui/field';
import { MentionTextarea } from '@/components/work/mention-textarea';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';
import { enqueueOffline, newClientKey } from '@/lib/offline';
import type { QuickAddPreset } from '@/lib/quick-add';
import type { ItemType, Priority, TemplateDefinition, TriageSuggestion } from '@/lib/types';

function addDays(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * The one form for new work. A task or a ticket: same fields, different words.
 * Templates fill the form, triage suggests values before save, and offline
 * creates wait in the device queue with a clientKey so a retry never makes a twin.
 */
export function NewItemDialog({
  open,
  onClose,
  defaultType = 'task',
  lockedType,
  defaultProjectId,
  defaultDeliverableId,
  defaultStatus,
  preset,
}: {
  open: boolean;
  onClose: () => void;
  defaultType?: ItemType;
  lockedType?: boolean;
  defaultProjectId?: string;
  defaultDeliverableId?: string;
  defaultStatus?: string;
  preset?: QuickAddPreset | null;
}) {
  const toast = useToast();
  const create = useCreateItem();
  const { data: projectData } = useProjects();
  const { data: peopleData } = usePeople();
  const { data: templateData } = useTemplates();

  const [type, setType] = React.useState<ItemType>(defaultType);
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [projectId, setProjectId] = React.useState(defaultProjectId ?? '');
  const [assigneeId, setAssigneeId] = React.useState('');
  const [priority, setPriority] = React.useState<Priority>('normal');
  const [dueDate, setDueDate] = React.useState('');
  const [estimateMinutes, setEstimateMinutes] = React.useState('');
  const [checklistText, setChecklistText] = React.useState('');
  const [tags, setTags] = React.useState<string[]>([]);
  const [templateId, setTemplateId] = React.useState('');
  const [triage, setTriage] = React.useState<TriageSuggestion | null>(null);
  const [triageBusy, setTriageBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const lastTriageKey = React.useRef('');

  React.useEffect(() => {
    if (!open) return;
    setType(defaultType);
    setTitle(preset?.title ?? '');
    setDescription('');
    setProjectId(preset?.projectId ?? defaultProjectId ?? '');
    setAssigneeId(preset?.assigneeId ?? '');
    setPriority(preset?.priority ?? 'normal');
    setDueDate(preset?.dueDate ?? '');
    setEstimateMinutes('');
    setChecklistText('');
    setTags([]);
    setTemplateId('');
    setTriage(null);
    setTriageBusy(false);
    setError(null);
    lastTriageKey.current = '';
  }, [open, defaultType, defaultProjectId, preset]);

  const templates = (templateData?.templates ?? []).filter((template) => template.kind === type);

  // Triage: 600ms after typing stops, or when a field loses focus. Never saves.
  React.useEffect(() => {
    if (!open) return;
    const trimmed = title.trim();
    if (trimmed.length < 6) {
      setTriage(null);
      return;
    }
    const key = `${type}|${trimmed}|${description.trim()}|${projectId}`;
    if (key === lastTriageKey.current) return;
    const handle = setTimeout(() => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      lastTriageKey.current = key;
      setTriageBusy(true);
      void apiFetch<{ suggestion: TriageSuggestion }>('/api/assistant/triage', {
        method: 'POST',
        body: { type, title: trimmed, description: description.trim(), projectId: projectId || undefined },
      })
        .then((result) => setTriage(result.suggestion))
        .catch(() => {
          // Suggestions are optional; saving still works.
        })
        .finally(() => setTriageBusy(false));
    }, 600);
    return () => clearTimeout(handle);
  }, [open, type, title, description, projectId]);

  const projects = projectData?.projects ?? [];
  const people = peopleData?.people ?? [];

  function applyTemplate(id: string) {
    setTemplateId(id);
    const template = templates.find((row) => row.id === id);
    if (!template) return;
    if (template.title) setTitle((current) => current || template.title || template.name);
    if (template.description) setDescription(template.description);
    if (template.projectId && projects.some((project) => project.id === template.projectId)) {
      setProjectId(template.projectId);
    }
    if (template.assigneeId && people.some((person) => person.id === template.assigneeId)) {
      setAssigneeId(template.assigneeId);
    }
    if (template.priority && ['low', 'normal', 'high', 'urgent'].includes(template.priority)) {
      setPriority(template.priority as Priority);
    }
    if (typeof template.dueInDays === 'number') setDueDate(addDays(template.dueInDays));
    if (typeof template.estimateMinutes === 'number') setEstimateMinutes(String(template.estimateMinutes));
    if (template.checklist && template.checklist.length > 0) setChecklistText(template.checklist.join('\n'));
  }

  function acceptAll() {
    if (!triage) return;
    setPriority(triage.priority);
    if (triage.assigneeId && people.some((person) => person.id === triage.assigneeId)) setAssigneeId(triage.assigneeId);
    if (triage.projectId && projects.some((project) => project.id === triage.projectId)) setProjectId(triage.projectId);
    if (triage.dueDate) setDueDate(triage.dueDate);
    if (triage.tags.length > 0) setTags(triage.tags.slice(0, 8));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) {
      setError('Give it a short title. You can add detail below.');
      return;
    }
    const clientKey = newClientKey();
    const payload = {
      type,
      title: title.trim(),
      description: description.trim() || undefined,
      projectId: projectId || undefined,
      assigneeId: assigneeId || undefined,
      deliverableId: defaultDeliverableId || undefined,
      status: defaultStatus,
      priority,
      dueDate: dueDate || undefined,
      estimateMinutes: estimateMinutes === '' ? undefined : Number(estimateMinutes),
      checklist: checklistText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      tags,
      clientKey,
    };

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      await enqueueOffline({ kind: 'create-item', body: payload });
      toast.info('You are offline. The item is saved on this device and will sync when you reconnect.');
      onClose();
      return;
    }

    try {
      const result = await create.mutateAsync(payload);
      toast.success(`${result.item.reference} added${assigneeId ? ' and assigned' : ''}.`);
      onClose();
    } catch (caught) {
      if (caught instanceof ApiError && caught.isOffline) {
        try {
          await enqueueOffline({ kind: 'create-item', body: payload });
          toast.info('Saved on this device. It will sync when you reconnect.');
          onClose();
          return;
        } catch {
          // Fall through to the normal error below.
        }
      }
      setError(caught instanceof ApiError ? caught.message : 'We could not save it. Try again.');
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={type === 'ticket' ? 'New ticket' : 'New task'}
      description={
        type === 'ticket'
          ? 'A request from a client, or something the team must answer.'
          : 'A piece of work. Add a project so it lands in the right place.'
      }
      size="lg"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" loading={create.isPending} onClick={(event) => void submit(event)}>
            {type === 'ticket' ? 'Create ticket' : 'Create task'}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-3.5" noValidate>
        {preset && preset.found.length > 0 ? (
          <p className="rounded-[8px] border border-accent/30 bg-accent-soft/50 px-3 py-2 text-[12px] leading-5 text-foreground-soft">
            <span className="font-medium text-foreground">Check the details.</span> Your line gave
            us: {preset.found.join(' · ')}. Change anything before you save.
          </p>
        ) : null}
        {lockedType ? null : (
          <div className="flex gap-2">
            {(['task', 'ticket'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => {
                  setType(option);
                  setTemplateId('');
                }}
                className={
                  option === type
                    ? 'flex-1 rounded-[8px] border border-accent bg-accent-soft px-3 py-2 text-[13px] font-medium text-accent'
                    : 'flex-1 rounded-[8px] border border-border px-3 py-2 text-[13px] text-foreground-soft transition-colors hover:bg-surface-muted'
                }
              >
                {option === 'task' ? 'Task' : 'Ticket'}
              </button>
            ))}
          </div>
        )}

        {templates.length > 0 ? (
          <Field label="Start from a template" htmlFor="template" hint="Fills the fields below. You can change anything.">
            <Select id="template" value={templateId} onChange={(event) => applyTemplate(event.target.value)}>
              <option value="">No template</option>
              {templates.map((template: TemplateDefinition) => (
                <option key={template.id} value={template.id}>
                  {template.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}

        <Field label="Title" htmlFor="title" error={error}>
          <Input
            id="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            invalid={Boolean(error)}
            placeholder={type === 'ticket' ? 'What does the client need?' : 'What needs to be done?'}
            autoFocus
          />
        </Field>

        {(triageBusy || triage) && title.trim().length >= 6 ? (
          <div className="space-y-2 rounded-[8px] border border-accent/30 bg-accent-soft/40 px-3 py-2.5 text-[12px]">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-medium text-foreground">
                <Sparkles className="size-3.5 text-accent" aria-hidden />
                Smart suggestions
                {triage ? (
                  <span className="font-normal text-muted-foreground">
                    ({triage.source === 'ai' ? 'assistant' : 'rules'})
                  </span>
                ) : null}
              </span>
              {triage ? (
                <div className="flex items-center gap-2">
                  <button type="button" onClick={acceptAll} className="text-[11.5px] font-medium text-accent hover:underline">
                    Accept all
                  </button>
                  <button
                    type="button"
                    onClick={() => setTriage(null)}
                    className="rounded p-0.5 text-muted-foreground hover:text-foreground"
                    aria-label="Dismiss suggestions"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ) : null}
            </div>
            {triageBusy && !triage ? (
              <p className="text-[11.5px] text-muted-foreground">Reading the title and details…</p>
            ) : null}
            {triage ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPriority(triage.priority)}
                  className="rounded-full border border-border bg-surface px-2 py-0.5 text-[11.5px] hover:border-accent"
                  title={triage.priorityReason}
                >
                  Priority: {triage.priority}
                </button>
                {triage.assigneeId && triage.assigneeName ? (
                  <button
                    type="button"
                    onClick={() => setAssigneeId(triage.assigneeId ?? '')}
                    className="rounded-full border border-border bg-surface px-2 py-0.5 text-[11.5px] hover:border-accent"
                  >
                    Assignee: {triage.assigneeName}
                  </button>
                ) : null}
                {triage.projectId ? (
                  <button
                    type="button"
                    onClick={() => setProjectId(triage.projectId ?? '')}
                    className="rounded-full border border-border bg-surface px-2 py-0.5 text-[11.5px] hover:border-accent"
                  >
                    Project: {triage.projectName ?? 'Suggested'}
                  </button>
                ) : null}
                {triage.dueDate ? (
                  <button
                    type="button"
                    onClick={() => setDueDate(triage.dueDate)}
                    className="rounded-full border border-border bg-surface px-2 py-0.5 text-[11.5px] hover:border-accent"
                  >
                    Due: {triage.dueDate}
                  </button>
                ) : null}
                {triage.tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setTags((current) => (current.includes(tag) ? current : [...current, tag].slice(0, 8)))}
                    className="rounded-full border border-border bg-surface px-2 py-0.5 text-[11.5px] hover:border-accent"
                  >
                    + {tag}
                  </button>
                ))}
              </div>
            ) : null}
            {triage && triage.questions.length > 0 ? (
              <div className="space-y-1 rounded-[6px] border border-border bg-surface px-2.5 py-2">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Missing information
                </p>
                <ul className="list-disc space-y-0.5 pl-4 text-[11.5px] leading-4 text-foreground-soft">
                  {triage.questions.map((question) => (
                    <li key={question}>{question}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {triage && triage.duplicates.length > 0 ? (
              <div className="space-y-1 rounded-[6px] border border-warning/30 bg-warning-soft/60 px-2.5 py-2">
                <p className="text-[11px] font-medium text-warning">Possible duplicates</p>
                <ul className="space-y-0.5">
                  {triage.duplicates.map((duplicate) => (
                    <li key={duplicate.id} className="truncate text-[11.5px]">
                      <span className="font-mono text-[10.5px] text-muted-foreground">{duplicate.reference}</span>{' '}
                      <Link href={duplicate.href} className="text-accent hover:underline" target="_blank">
                        {duplicate.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}

        <Field label="Details" htmlFor="description" hint="Optional. Steps, links, or what done means.">
          <MentionTextarea
            id="description"
            value={description}
            onChange={setDescription}
            placeholder="Add anything the person doing the work should know."
            className="min-h-20"
          />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Project" htmlFor="project">
            <Select id="project" value={projectId} onChange={(event) => setProjectId(event.target.value)}>
              <option value="">No project</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Assignee" htmlFor="assignee">
            <Select id="assignee" value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}>
              <option value="">Nobody yet</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Priority" htmlFor="priority">
            <Select
              id="priority"
              value={priority}
              onChange={(event) => setPriority(event.target.value as Priority)}
            >
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </Select>
          </Field>

          <Field label="Due date" htmlFor="due">
            <Input
              id="due"
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
            />
          </Field>

          <Field label="Estimate (minutes)" htmlFor="estimate" hint="Used by capacity planning.">
            <Input
              id="estimate"
              type="number"
              min={0}
              value={estimateMinutes}
              onChange={(event) => setEstimateMinutes(event.target.value)}
              placeholder="60"
            />
          </Field>

          <Field label="Checklist" htmlFor="checklist" hint="One step per line.">
            <Textarea
              id="checklist"
              value={checklistText}
              onChange={(event) => setChecklistText(event.target.value)}
              placeholder={'Write the copy\nSend for review'}
              className="min-h-16 text-[12.5px]"
            />
          </Field>
        </div>
      </form>
    </Dialog>
  );
}
