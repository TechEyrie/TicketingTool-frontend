'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Bell, BellOff, Bot, ClipboardList, Copy, Plus, Trash2, Zap } from 'lucide-react';
import * as React from 'react';

import { useSession } from '@/components/session-provider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Select } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';
import { disablePush, enablePush, pushIsOn, pushSupported } from '@/lib/push';
import {
  useAgents,
  useAutomations,
  useIntakeForms,
  useProjects,
  useTemplates,
  useWorkspaceInfo,
} from '@/lib/queries';
import type { AgentDefinition, AutomationRule, IntakeFormDefinition, SlaPolicy } from '@/lib/types';
import { timeAgo } from '@/lib/utils';

const PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const;
const DEFAULT_POLICIES: Record<string, SlaPolicy> = {
  low: { firstResponseMins: 480, resolveMins: 2880 },
  normal: { firstResponseMins: 240, resolveMins: 1440 },
  high: { firstResponseMins: 60, resolveMins: 480 },
  urgent: { firstResponseMins: 30, resolveMins: 240 },
};

/* ------------------------------------------------------------------ */
/* SLA, capacity, billing                                              */
/* ------------------------------------------------------------------ */

export function SlaCapacityCard({ canManage }: { canManage: boolean }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data } = useWorkspaceInfo();
  const [enabled, setEnabled] = React.useState(true);
  const [policies, setPolicies] = React.useState<Record<string, SlaPolicy>>(DEFAULT_POLICIES);
  const [capacity, setCapacity] = React.useState('40');
  const [rate, setRate] = React.useState('0');
  const [currency, setCurrency] = React.useState('USD');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!data) return;
    const settings = data.workspace.settings;
    setEnabled(settings.sla?.enabled !== false);
    setPolicies({ ...DEFAULT_POLICIES, ...(settings.sla?.policies ?? {}) });
    setCapacity(String(settings.capacityHoursPerWeek ?? 40));
    setRate(String(settings.defaultHourlyRate ?? 0));
    setCurrency(settings.currency ?? 'USD');
  }, [data]);

  async function save() {
    const hours = Number(capacity);
    const hourly = Number(rate);
    if (!Number.isFinite(hours) || hours < 1 || hours > 168) {
      toast.error('Capacity must be between 1 and 168 hours per week.');
      return;
    }
    if (!Number.isFinite(hourly) || hourly < 0) {
      toast.error('Hourly rate must be 0 or more.');
      return;
    }
    if (!/^[A-Za-z]{3,8}$/.test(currency.trim())) {
      toast.error('Currency must be a 3 to 8 letter code, like USD.');
      return;
    }
    for (const priority of PRIORITIES) {
      const row = policies[priority];
      if (!row || !Number.isFinite(row.firstResponseMins) || row.firstResponseMins < 1 || row.resolveMins < 1) {
        toast.error(`SLA minutes for ${priority} must be 1 or more.`);
        return;
      }
    }
    setSaving(true);
    try {
      await apiFetch('/api/workspaces/current', {
        method: 'PATCH',
        body: {
          settings: {
            sla: { enabled, policies },
            capacityHoursPerWeek: hours,
            defaultHourlyRate: hourly,
            currency: currency.trim().toUpperCase(),
          },
        },
      });
      await queryClient.invalidateQueries({ queryKey: ['workspace'] });
      await queryClient.invalidateQueries({ queryKey: ['items'] });
      toast.success('SLA and capacity settings saved.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not save these settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>SLA, capacity and billing</CardTitle>
        <CardDescription>
          Response and resolve clocks by priority, weekly hours per person for capacity, and the hourly rate used for billable value.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <label className="flex items-start gap-2.5">
          <input
            type="checkbox"
            checked={enabled}
            disabled={!canManage}
            onChange={(event) => setEnabled(event.target.checked)}
            className="mt-0.5 size-3.5 accent-[var(--accent)]"
          />
          <span>
            <span className="block text-[12.5px] font-medium">Track SLA clocks on tickets</span>
            <span className="block text-[11.5px] text-muted-foreground">
              When on, every new ticket gets a first-response and resolve due time. The watchdog flags breaches every minute.
            </span>
          </span>
        </label>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[380px] text-[12px]">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                <th className="py-1.5 pr-3 font-medium">Priority</th>
                <th className="px-2 py-1.5 font-medium">First response (minutes)</th>
                <th className="px-2 py-1.5 font-medium">Resolve (minutes)</th>
              </tr>
            </thead>
            <tbody>
              {PRIORITIES.map((priority) => {
                const row = policies[priority] ?? DEFAULT_POLICIES.normal!;
                return (
                  <tr key={priority} className="border-t border-border/70">
                    <td className="py-1.5 pr-3 font-medium capitalize">{priority}</td>
                    <td className="px-2 py-1.5">
                      <Input
                        type="number"
                        min={1}
                        value={row.firstResponseMins}
                        disabled={!canManage || !enabled}
                        onChange={(event) =>
                          setPolicies((current) => ({
                            ...current,
                            [priority]: { ...row, firstResponseMins: Number(event.target.value) },
                          }))
                        }
                        className="h-8 w-28"
                        aria-label={`${priority} first response minutes`}
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <Input
                        type="number"
                        min={1}
                        value={row.resolveMins}
                        disabled={!canManage || !enabled}
                        onChange={(event) =>
                          setPolicies((current) => ({
                            ...current,
                            [priority]: { ...row, resolveMins: Number(event.target.value) },
                          }))
                        }
                        className="h-8 w-28"
                        aria-label={`${priority} resolve minutes`}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Capacity (hours / week / person)" htmlFor="ws-capacity">
            <Input
              id="ws-capacity"
              type="number"
              min={1}
              max={168}
              value={capacity}
              disabled={!canManage}
              onChange={(event) => setCapacity(event.target.value)}
            />
          </Field>
          <Field label="Hourly rate" htmlFor="ws-rate" hint="Used for billable value in reports. 0 hides value.">
            <Input
              id="ws-rate"
              type="number"
              min={0}
              value={rate}
              disabled={!canManage}
              onChange={(event) => setRate(event.target.value)}
            />
          </Field>
          <Field label="Currency" htmlFor="ws-currency">
            <Input
              id="ws-currency"
              value={currency}
              maxLength={8}
              disabled={!canManage}
              onChange={(event) => setCurrency(event.target.value.toUpperCase())}
            />
          </Field>
        </div>

        {canManage ? (
          <Button size="sm" loading={saving} onClick={() => void save()}>
            Save SLA and capacity
          </Button>
        ) : (
          <p className="text-[12px] text-muted-foreground">Only owners and admins can change these.</p>
        )}
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Automations builder                                                 */
/* ------------------------------------------------------------------ */

const TRIGGERS: Array<{ value: string; label: string }> = [
  { value: 'created', label: 'When an item is created' },
  { value: 'status_changed', label: 'When the status changes' },
  { value: 'assigned', label: 'When the assignee changes' },
  { value: 'comment_added', label: 'When a comment is added' },
  { value: 'time_logged', label: 'When time is logged' },
  { value: 'sla_breached', label: 'When an SLA is breached' },
];

const ACTION_TYPES: Array<{ value: string; label: string; placeholder: string }> = [
  { value: 'set_status', label: 'Set status', placeholder: 'in_progress, todo, done…' },
  { value: 'set_priority', label: 'Set priority', placeholder: 'low, normal, high, urgent' },
  { value: 'set_assignee', label: 'Assign to', placeholder: 'person email or name, or unassigned' },
  { value: 'set_due_days', label: 'Set due in days', placeholder: '3' },
  { value: 'add_tag', label: 'Add tag', placeholder: 'urgent' },
  { value: 'add_comment', label: 'Add internal comment', placeholder: 'Thanks, we are on it.' },
  { value: 'notify', label: 'Notify', placeholder: 'assignee, team, or person email' },
  { value: 'webhook', label: 'Send webhook', placeholder: 'https://hooks.slack.com/… or any URL' },
];

const FIELDS = ['type', 'status', 'priority', 'project', 'client', 'assignee'];

export function AutomationsCard({ canManage }: { canManage: boolean }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data, isLoading } = useAutomations();
  const [name, setName] = React.useState('');
  const [trigger, setTrigger] = React.useState('status_changed');
  const [condField, setCondField] = React.useState('');
  const [condValue, setCondValue] = React.useState('');
  const [match, setMatch] = React.useState<'all' | 'any'>('all');
  const [actions, setActions] = React.useState<Array<{ type: string; value: string; delayMins: string }>>([
    { type: 'notify', value: 'assignee', delayMins: '' },
  ]);
  const [busy, setBusy] = React.useState(false);

  const rules = data?.automations ?? [];
  const runs = data?.runs ?? [];
  const secret = data?.secret ?? '';

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ['automations'] });
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      toast.error('Give the automation a name.');
      return;
    }
    const cleanActions = actions
      .filter((action) => action.type === 'notify' || action.type === 'set_assignee' || action.value.trim())
      .map((action) => ({
        type: action.type,
        value: action.type === 'set_due_days' ? Number(action.value) || 0 : action.value.trim(),
        ...(Number(action.delayMins) > 0 ? { delayMins: Math.round(Number(action.delayMins)) } : {}),
      }));
    if (cleanActions.length === 0) {
      toast.error('Add at least one action.');
      return;
    }
    setBusy(true);
    try {
      await apiFetch('/api/automations', {
        method: 'POST',
        body: {
          name: name.trim(),
          trigger,
          enabled: true,
          match,
          conditions: condField && condValue.trim() ? [{ field: condField, value: condValue.trim() }] : [],
          actions: cleanActions,
        },
      });
      setName('');
      setCondField('');
      setCondValue('');
      setActions([{ type: 'notify', value: 'assignee', delayMins: '' }]);
      setMatch('all');
      await refresh();
      toast.success('Automation created. It runs on the next matching change.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not create the automation.');
    } finally {
      setBusy(false);
    }
  }

  async function toggle(rule: AutomationRule) {
    try {
      await apiFetch(`/api/automations/${rule.id}`, {
        method: 'PATCH',
        body: { enabled: !rule.enabled },
      });
      await refresh();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not change the rule.');
    }
  }

  async function remove(rule: AutomationRule) {
    try {
      await apiFetch(`/api/automations/${rule.id}`, { method: 'DELETE' });
      await refresh();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not delete the rule.');
    }
  }

  function actionLabel(type: string): string {
    return ACTION_TYPES.find((row) => row.value === type)?.label ?? type;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Zap className="size-3.5 text-accent" aria-hidden />
          Automations
        </CardTitle>
        <CardDescription>
          When something happens, change the item, add a tag or comment, send an in-app notice, or call a webhook with a signed payload. Add a delay in minutes to run a step later. Rules run once per event and never loop.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : rules.length === 0 ? (
          <p className="text-[12.5px] text-muted-foreground">No automations yet.</p>
        ) : (
          <ul className="divide-y divide-border/70">
            {rules.map((rule) => (
              <li key={rule.id} className="flex flex-wrap items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-medium">
                    {rule.name}
                    {!rule.enabled ? (
                      <span className="ml-1.5 rounded-full bg-surface-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                        Off
                      </span>
                    ) : null}
                  </p>
                  <p className="truncate text-[11.5px] text-muted-foreground">
                    {TRIGGERS.find((row) => row.value === rule.trigger)?.label ?? rule.trigger}
                    {rule.conditions.length > 0
                      ? ` · ${rule.conditions.map((row) => `${row.field} = ${row.value}`).join(rule.match === 'any' ? ' or ' : ' and ')}`
                      : ''}
                    {' → '}
                    {rule.actions.map((row) => `${actionLabel(row.type)}${row.value !== null && row.value !== undefined && row.value !== '' ? ` (${row.value})` : ''}${row.delayMins ? ` after ${row.delayMins} min` : ''}`).join(', ')}
                  </p>
                </div>
                {canManage ? (
                  <>
                    <Button size="sm" variant="secondary" className="h-7" onClick={() => void toggle(rule)}>
                      {rule.enabled ? 'Turn off' : 'Turn on'}
                    </Button>
                    <button
                      type="button"
                      onClick={() => void remove(rule)}
                      className="rounded p-1.5 text-muted-foreground hover:text-danger"
                      aria-label={`Delete automation ${rule.name}`}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        <div className="space-y-1.5 border-t border-border pt-3">
          <p className="text-[12px] font-medium">Recent runs</p>
          {runs.length === 0 ? (
            <p className="text-[12px] text-muted-foreground">No runs yet. Rules record each run here (last 50).</p>
          ) : (
            <ul className="max-h-52 space-y-1 overflow-y-auto pr-1">
              {runs.slice(0, 15).map((run) => (
                <li key={run.id} className="rounded-[7px] border border-border px-2.5 py-1.5 text-[11.5px]">
                  <p className="flex flex-wrap items-center gap-x-2">
                    <span className={run.ok ? 'text-success' : 'text-danger'}>{run.ok ? 'OK' : 'Failed'}</span>
                    <span className="font-medium">{run.ruleName}</span>
                    {run.itemLabel ? <span className="text-muted-foreground">{run.itemLabel}</span> : null}
                    <span className="ml-auto text-muted-foreground">{timeAgo(run.at)}</span>
                  </p>
                  {run.steps.length > 0 ? (
                    <p className="mt-0.5 text-muted-foreground">{run.steps.join(' · ')}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {secret ? (
            <p className="break-all text-[11px] text-muted-foreground">
              Webhook requests carry <code className="rounded bg-surface-muted px-1">X-Saqrih-Signature: sha256=…</code> using the workspace secret{' '}
              <code className="rounded bg-surface-muted px-1">{secret}</code>. Check it with HMAC-SHA256 over the raw body.
            </p>
          ) : null}
        </div>

        {canManage ? (
          <form onSubmit={create} className="space-y-2.5 border-t border-border pt-3">
            <p className="text-[12px] font-medium">New automation</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Rule name, e.g. Urgent tickets go to the lead"
                className="h-8"
              />
              <Select value={trigger} onChange={(event) => setTrigger(event.target.value)} className="h-8">
                {TRIGGERS.map((row) => (
                  <option key={row.value} value={row.value}>
                    {row.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Select value={condField} onChange={(event) => setCondField(event.target.value)} className="h-8" aria-label="Condition field">
                <option value="">No condition (always run)</option>
                {FIELDS.map((field) => (
                  <option key={field} value={field}>
                    Only if {field} is…
                  </option>
                ))}
              </Select>
              <Input
                value={condValue}
                onChange={(event) => setCondValue(event.target.value)}
                disabled={!condField}
                placeholder="Value, e.g. urgent"
                className="h-8"
              />
              {condField ? (
                <Select
                  value={match}
                  onChange={(event) => setMatch(event.target.value as 'all' | 'any')}
                  className="h-8 sm:col-span-2"
                  aria-label="Condition match mode"
                >
                  <option value="all">Match all conditions</option>
                  <option value="any">Match any condition</option>
                </Select>
              ) : null}
            </div>
            <div className="space-y-1.5">
              {actions.map((action, index) => {
                const meta = ACTION_TYPES.find((row) => row.value === action.type);
                return (
                  <div key={index} className="flex items-center gap-2">
                    <Select
                      value={action.type}
                      onChange={(event) =>
                        setActions((current) =>
                          current.map((row, rowIndex) =>
                            rowIndex === index ? { ...row, type: event.target.value, value: event.target.value === 'notify' ? 'assignee' : '' } : row,
                          ),
                        )
                      }
                      className="h-8 w-44 shrink-0"
                      aria-label="Action type"
                    >
                      {ACTION_TYPES.map((row) => (
                        <option key={row.value} value={row.value}>
                          {row.label}
                        </option>
                      ))}
                    </Select>
                    <Input
                      value={action.value}
                      onChange={(event) =>
                        setActions((current) =>
                          current.map((row, rowIndex) => (rowIndex === index ? { ...row, value: event.target.value } : row)),
                        )
                      }
                      placeholder={meta?.placeholder ?? ''}
                      className="h-8 flex-1"
                    />
                    <Input
                      type="number"
                      min={0}
                      max={43200}
                      value={action.delayMins}
                      onChange={(event) =>
                        setActions((current) =>
                          current.map((row, rowIndex) => (rowIndex === index ? { ...row, delayMins: event.target.value } : row)),
                        )
                      }
                      placeholder="Delay min"
                      title="Wait this many minutes before running the step"
                      className="h-8 w-24 shrink-0"
                      aria-label="Delay in minutes"
                    />
                    {actions.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => setActions((current) => current.filter((_, rowIndex) => rowIndex !== index))}
                        className="rounded p-1 text-muted-foreground hover:text-danger"
                        aria-label="Remove action"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    ) : null}
                  </div>
                );
              })}
              {actions.length < 4 ? (
                <button
                  type="button"
                  onClick={() => setActions((current) => [...current, { type: 'add_tag', value: '', delayMins: '' }])}
                  className="flex items-center gap-1 text-[11.5px] font-medium text-accent hover:underline"
                >
                  <Plus className="size-3" aria-hidden />
                  Add action
                </button>
              ) : null}
            </div>
            <Button type="submit" size="sm" loading={busy}>
              Add automation
            </Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Templates                                                           */
/* ------------------------------------------------------------------ */

export function TemplatesCard() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data, isLoading } = useTemplates();
  const templates = data?.templates ?? [];

  async function remove(id: string) {
    try {
      await apiFetch(`/api/templates/${id}`, { method: 'DELETE' });
      await queryClient.invalidateQueries({ queryKey: ['templates'] });
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not delete the template.');
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ClipboardList className="size-3.5 text-accent" aria-hidden />
          Templates
        </CardTitle>
        <CardDescription>
          Reusable task and ticket drafts. Pick one in the New item dialog, or save any item from its detail page.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : templates.length === 0 ? (
          <p className="text-[12.5px] text-muted-foreground">
            No templates yet. Open a task and choose &quot;Save as template&quot;.
          </p>
        ) : (
          <ul className="divide-y divide-border/70">
            {templates.map((template) => (
              <li key={template.id} className="flex items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-medium">{template.name}</p>
                  <p className="truncate text-[11.5px] text-muted-foreground">
                    {template.kind}
                    {template.estimateMinutes ? ` · ${template.estimateMinutes} min estimate` : ''}
                    {template.checklist && template.checklist.length > 0
                      ? ` · ${template.checklist.length} checklist step(s)`
                      : ''}
                    {template.deliverables && template.deliverables.length > 0
                      ? ` · ${template.deliverables.length} deliverable(s)`
                      : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void remove(template.id)}
                  className="rounded p-1.5 text-muted-foreground hover:text-danger"
                  aria-label={`Delete template ${template.name}`}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Intake forms                                                        */
/* ------------------------------------------------------------------ */

export function IntakeFormsCard({ canManage }: { canManage: boolean }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { workspace } = useSession();
  const { data, isLoading } = useIntakeForms();
  const { data: projectData } = useProjects();
  const [name, setName] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [intro, setIntro] = React.useState('');
  const [projectId, setProjectId] = React.useState('');
  const [priority, setPriority] = React.useState('normal');
  const [busy, setBusy] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const forms = data?.forms ?? [];
  const slug = workspace?.slug ?? '';

  function formUrl(form: IntakeFormDefinition): string {
    if (typeof window === 'undefined') return `/intake/${slug}/${form.slug}`;
    return `${window.location.origin}/intake/${slug}/${form.slug}`;
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      toast.error('Give the form a name.');
      return;
    }
    setBusy(true);
    try {
      await apiFetch('/api/intake-forms', {
        method: 'POST',
        body: {
          name: name.trim(),
          title: title.trim() || name.trim(),
          intro: intro.trim() || null,
          projectIds: projectId ? [projectId] : [],
          defaultPriority: priority,
          active: true,
        },
      });
      setName('');
      setTitle('');
      setIntro('');
      setProjectId('');
      await queryClient.invalidateQueries({ queryKey: ['intake-forms'] });
      toast.success('Intake form created. Share its link with anyone.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not create the form.');
    } finally {
      setBusy(false);
    }
  }

  async function toggle(form: IntakeFormDefinition) {
    try {
      await apiFetch(`/api/intake-forms/${form.id}`, { method: 'PATCH', body: { active: !form.active } });
      await queryClient.invalidateQueries({ queryKey: ['intake-forms'] });
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not update the form.');
    }
  }

  async function remove(form: IntakeFormDefinition) {
    try {
      await apiFetch(`/api/intake-forms/${form.id}`, { method: 'DELETE' });
      await queryClient.invalidateQueries({ queryKey: ['intake-forms'] });
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not delete the form.');
    }
  }

  async function copy(form: IntakeFormDefinition) {
    try {
      await navigator.clipboard.writeText(formUrl(form));
      setCopiedId(form.id);
      setTimeout(() => setCopiedId((current) => (current === form.id ? null : current)), 1500);
    } catch {
      toast.error('Copy failed. Select the link and copy it yourself.');
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Public intake forms</CardTitle>
        <CardDescription>
          A page anyone can open without an account. Submissions become tickets in this workspace.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : forms.length === 0 ? (
          <p className="text-[12.5px] text-muted-foreground">No intake forms yet.</p>
        ) : (
          <ul className="divide-y divide-border/70">
            {forms.map((form) => (
              <li key={form.id} className="space-y-1.5 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="min-w-0 flex-1 truncate text-[12.5px] font-medium">
                    {form.name}
                    {!form.active ? (
                      <span className="ml-1.5 rounded-full bg-surface-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                        Closed
                      </span>
                    ) : null}
                  </p>
                  <Button size="sm" variant="secondary" className="h-7" onClick={() => void copy(form)}>
                    <Copy className="size-3" aria-hidden />
                    {copiedId === form.id ? 'Copied' : 'Copy link'}
                  </Button>
                  {canManage ? (
                    <>
                      <Button size="sm" variant="secondary" className="h-7" onClick={() => void toggle(form)}>
                        {form.active ? 'Close' : 'Open'}
                      </Button>
                      <button
                        type="button"
                        onClick={() => void remove(form)}
                        className="rounded p-1.5 text-muted-foreground hover:text-danger"
                        aria-label={`Delete form ${form.name}`}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </>
                  ) : null}
                </div>
                <p className="break-all rounded-[6px] bg-surface-muted/50 px-2 py-1 font-mono text-[10.5px] text-muted-foreground">
                  {formUrl(form)}
                </p>
              </li>
            ))}
          </ul>
        )}

        {canManage ? (
          <form onSubmit={create} className="space-y-2.5 border-t border-border pt-3">
            <p className="text-[12px] font-medium">New intake form</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name, e.g. Website support" className="h-8" />
              <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Heading shown to visitors" className="h-8" />
            </div>
            <Input value={intro} onChange={(event) => setIntro(event.target.value)} placeholder="Short intro text (optional)" className="h-8" />
            <div className="grid gap-2 sm:grid-cols-2">
              <Select value={projectId} onChange={(event) => setProjectId(event.target.value)} className="h-8" aria-label="Default project">
                <option value="">No default project</option>
                {(projectData?.projects ?? []).map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </Select>
              <Select value={priority} onChange={(event) => setPriority(event.target.value)} className="h-8" aria-label="Default priority">
                {PRIORITIES.map((value) => (
                  <option key={value} value={value}>
                    Default priority: {value}
                  </option>
                ))}
              </Select>
            </div>
            <Button type="submit" size="sm" loading={busy}>
              Create form
            </Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Scheduled AI agents                                                 */
/* ------------------------------------------------------------------ */

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function AgentsCard({ canManage }: { canManage: boolean }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data, isLoading } = useAgents();
  const [name, setName] = React.useState('');
  const [prompt, setPrompt] = React.useState('');
  const [freq, setFreq] = React.useState<'daily' | 'weekdays' | 'weekly'>('weekdays');
  const [time, setTime] = React.useState('09:00');
  const [dayOfWeek, setDayOfWeek] = React.useState(1);
  const [busy, setBusy] = React.useState(false);

  const agents = data?.agents ?? [];

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ['agents'] });
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || !prompt.trim()) {
      toast.error('Agents need a name and an instruction.');
      return;
    }
    setBusy(true);
    try {
      await apiFetch('/api/agents', {
        method: 'POST',
        body: {
          name: name.trim(),
          prompt: prompt.trim(),
          enabled: true,
          schedule: { freq, time: /^\d{2}:\d{2}$/.test(time) ? time : '09:00', dayOfWeek },
        },
      });
      setName('');
      setPrompt('');
      await refresh();
      toast.success('Agent scheduled. Its proposals wait for approval on the Overview page.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not create the agent.');
    } finally {
      setBusy(false);
    }
  }

  async function toggle(agent: AgentDefinition) {
    try {
      await apiFetch(`/api/agents/${agent.id}`, { method: 'PATCH', body: { enabled: !agent.enabled } });
      await refresh();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not change the agent.');
    }
  }

  async function remove(agent: AgentDefinition) {
    try {
      await apiFetch(`/api/agents/${agent.id}`, { method: 'DELETE' });
      await refresh();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not delete the agent.');
    }
  }

  function scheduleText(agent: AgentDefinition): string {
    const schedule = agent.schedule;
    if (!schedule) return '';
    if (schedule.freq === 'weekdays') return `Weekdays at ${schedule.time}`;
    if (schedule.freq === 'weekly') return `${WEEKDAYS[schedule.dayOfWeek ?? 1]}s at ${schedule.time}`;
    return `Daily at ${schedule.time}`;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bot className="size-3.5 text-accent" aria-hidden />
          Scheduled AI agents
        </CardTitle>
        <CardDescription>
          Agents look at the workspace on a schedule and propose changes. Nothing happens until an owner or admin approves a proposal.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : agents.length === 0 ? (
          <p className="text-[12.5px] text-muted-foreground">No agents yet.</p>
        ) : (
          <ul className="divide-y divide-border/70">
            {agents.map((agent) => (
              <li key={agent.id} className="flex flex-wrap items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-medium">
                    {agent.name}
                    {!agent.enabled ? (
                      <span className="ml-1.5 rounded-full bg-surface-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                        Off
                      </span>
                    ) : null}
                  </p>
                  <p className="truncate text-[11.5px] text-muted-foreground">
                    {scheduleText(agent)}
                    {agent.lastRunAt ? ` · last run ${timeAgo(agent.lastRunAt)}` : ' · not run yet'}
                    {agent.nextRunAt && agent.enabled ? ` · next ${new Date(agent.nextRunAt).toLocaleString()}` : ''}
                  </p>
                </div>
                {canManage ? (
                  <>
                    <Button size="sm" variant="secondary" className="h-7" onClick={() => void toggle(agent)}>
                      {agent.enabled ? 'Pause' : 'Resume'}
                    </Button>
                    <button
                      type="button"
                      onClick={() => void remove(agent)}
                      className="rounded p-1.5 text-muted-foreground hover:text-danger"
                      aria-label={`Delete agent ${agent.name}`}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        {canManage ? (
          <form onSubmit={create} className="space-y-2.5 border-t border-border pt-3">
            <p className="text-[12px] font-medium">New agent</p>
            <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name, e.g. Morning triage" className="h-8" />
            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              rows={3}
              maxLength={4000}
              placeholder="Instruction: what should the agent look for, and what changes should it propose? e.g. Flag tickets with no reply for two days and suggest a reminder comment."
              className="w-full rounded-[8px] border border-border bg-surface px-3 py-2 text-[12.5px] outline-none focus:border-accent"
            />
            <div className="grid gap-2 sm:grid-cols-3">
              <Select
                value={freq}
                onChange={(event) => setFreq(event.target.value as 'daily' | 'weekdays' | 'weekly')}
                className="h-8"
                aria-label="Agent frequency"
              >
                <option value="daily">Every day</option>
                <option value="weekdays">Weekdays</option>
                <option value="weekly">Once a week</option>
              </Select>
              {freq === 'weekly' ? (
                <Select
                  value={String(dayOfWeek)}
                  onChange={(event) => setDayOfWeek(Number(event.target.value))}
                  className="h-8"
                  aria-label="Agent day of week"
                >
                  {WEEKDAYS.map((day, index) => (
                    <option key={day} value={index}>
                      {day}
                    </option>
                  ))}
                </Select>
              ) : null}
              <Input type="time" value={time} onChange={(event) => setTime(event.target.value)} className="h-8" aria-label="Agent time" />
            </div>
            <Button type="submit" size="sm" loading={busy}>
              Schedule agent
            </Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Browser push toggle (Account tab)                                   */
/* ------------------------------------------------------------------ */

export function PushToggle() {
  const toast = useToast();
  const [supported, setSupported] = React.useState(true);
  const [on, setOn] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!pushSupported()) {
      setSupported(false);
      return;
    }
    void pushIsOn().then(setOn).catch(() => setOn(false));
  }, []);

  async function toggle() {
    setBusy(true);
    try {
      if (on) {
        await disablePush();
        setOn(false);
        toast.success('Browser push turned off on this device.');
      } else {
        const result = await enablePush();
        if (result === 'enabled') {
          setOn(true);
          toast.success('Browser push turned on for this device.');
        } else if (result === 'denied') {
          toast.error('Notifications are blocked in your browser settings for this site.');
        } else if (result === 'off') {
          toast.error('Push is not configured on the server yet. In-app notices still work.');
        } else {
          toast.error('This browser does not support push notifications.');
        }
      }
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not change push notifications.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {on ? <Bell className="size-3.5 text-accent" aria-hidden /> : <BellOff className="size-3.5 text-muted-foreground" aria-hidden />}
          Browser push notifications
        </CardTitle>
        <CardDescription>
          Optional. When enabled, this browser shows a desktop or phone notification for assignments, mentions, SLA breaches and approvals. In-app notices work either way. No email is sent.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!supported ? (
          <p className="text-[12.5px] text-muted-foreground">This browser does not support push notifications.</p>
        ) : (
          <Button size="sm" variant={on ? 'secondary' : 'primary'} loading={busy} onClick={() => void toggle()}>
            {on ? <BellOff className="size-3.5" aria-hidden /> : <Bell className="size-3.5" aria-hidden />}
            {on ? 'Turn off on this device' : 'Turn on for this device'}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
