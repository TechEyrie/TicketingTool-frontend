'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Check, Copy, KeyRound, Loader2, ShieldAlert, Trash2, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import * as React from 'react';

import { useSession } from '@/components/session-provider';
import {
  AgentsCard,
  AutomationsCard,
  IntakeFormsCard,
  PushToggle,
  SlaCapacityCard,
  TemplatesCard,
} from '@/components/settings/part2';
import { ThemeChoice } from '@/components/theme-toggle';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/toast';
import { useApiKeys, useWorkspaceInfo } from '@/lib/queries';
import { apiFetch, ApiError } from '@/lib/api';
import { uploadImageOnly } from '@/lib/upload';
import { formatDate } from '@/lib/format';
import { useHealth } from '@/lib/use-health';

type Tab = 'workspace' | 'automations' | 'forms' | 'account' | 'keys' | 'danger';

export default function SettingsPage() {
  const { canManage, session, workspace, refresh } = useSession();
  const [tab, setTab] = React.useState<Tab>('workspace');

  React.useEffect(() => {
    const value = new URLSearchParams(window.location.search).get('tab');
    if (
      value === 'account' ||
      value === 'keys' ||
      value === 'danger' ||
      value === 'workspace' ||
      value === 'automations' ||
      value === 'forms'
    ) {
      setTab(value);
    }
  }, []);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-[19px] font-semibold tracking-[-0.02em]">Settings</h1>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          {workspace?.name ?? 'Workspace'} · {canManage ? 'owners and admins can change everything here' : 'some sections need an admin'}
        </p>
      </header>

      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'workspace', label: 'Workspace' },
          { value: 'automations', label: 'Automations & agents' },
          { value: 'forms', label: 'Templates & intake' },
          { value: 'account', label: 'Your account' },
          { value: 'keys', label: 'API keys' },
          { value: 'danger', label: 'Danger zone' },
        ]}
      />

      {tab === 'workspace' ? <WorkspaceSettings canManage={canManage} onSaved={refresh} /> : null}
      {tab === 'automations' ? (
        <div className="space-y-4">
          <AutomationsCard canManage={canManage} />
          <AgentsCard canManage={canManage} />
        </div>
      ) : null}
      {tab === 'forms' ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <TemplatesCard />
          <IntakeFormsCard canManage={canManage} />
        </div>
      ) : null}
      {tab === 'account' ? <AccountSettings /> : null}
      {tab === 'keys' ? <KeySettings canManage={canManage} /> : null}
      {tab === 'danger' ? <DangerSettings canManage={canManage} /> : null}

      {session ? (
        <p className="pb-2 text-[11.5px] text-muted-foreground">
          Signed in as {session.user.email} since {formatDate(session.user.createdAt)}
        </p>
      ) : null}
    </div>
  );
}

function WorkspaceSettings({ canManage, onSaved }: { canManage: boolean; onSaved: () => Promise<void> }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data, isLoading } = useWorkspaceInfo();
  const { data: health } = useHealth();

  const [form, setForm] = React.useState({ name: '', brandName: '', supportEmail: '', logoUrl: '' });
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const [assistantForm, setAssistantForm] = React.useState({ enabled: true, monthlyLimit: 300 });
  const [savingAssistant, setSavingAssistant] = React.useState(false);

  React.useEffect(() => {
    if (!data) return;
    setForm({
      name: data.workspace.name,
      brandName: data.workspace.settings.brandName ?? '',
      supportEmail: data.workspace.settings.supportEmail ?? '',
      logoUrl: data.workspace.settings.logoUrl ?? '',
    });
    const assistant = data.workspace.settings.assistant;
    setAssistantForm({
      enabled: assistant?.enabled !== false,
      monthlyLimit: assistant?.monthlyLimit ?? 300,
    });
  }, [data]);

  async function saveAssistant() {
    const limit = Number(assistantForm.monthlyLimit);
    if (!Number.isFinite(limit) || limit < 0) {
      toast.error('The monthly limit must be 0 or more. Use 0 for no limit.');
      return;
    }
    setSavingAssistant(true);
    try {
      await apiFetch('/api/workspaces/current', {
        method: 'PATCH',
        body: {
          settings: {
            assistant: { enabled: assistantForm.enabled, monthlyLimit: Math.round(limit) },
          },
        },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['workspace'] }),
        queryClient.invalidateQueries({ queryKey: ['health'] }),
      ]);
      toast.success('Assistant settings saved.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not save the assistant settings.');
    } finally {
      setSavingAssistant(false);
    }
  }

  async function save() {
    if (!form.name.trim()) {
      toast.error('A workspace needs a name.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/workspaces/current', {
        method: 'PATCH',
        body: {
          name: form.name.trim(),
          settings: {
            brandName: form.brandName.trim() || null,
            supportEmail: form.supportEmail.trim() || null,
            logoUrl: form.logoUrl || null,
          },
        },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['workspace'] }),
        onSaved(),
      ]);
      toast.success('Workspace updated.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not save it.');
    } finally {
      setSaving(false);
    }
  }

  async function uploadLogo(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImageOnly(file, 'branding');
      setForm((current) => ({ ...current, logoUrl: url }));
      toast.success('Logo uploaded. Save to apply it.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'The upload did not finish.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  if (isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
      <Card>
        <CardHeader>
          <CardTitle>Workspace</CardTitle>
          <CardDescription>What your team sees in the app.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3.5">
          <Field label="Workspace name" htmlFor="ws-name">
            <Input
              id="ws-name"
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              disabled={!canManage}
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Client brand name" htmlFor="ws-brand" hint="Shown in the client portal.">
              <Input
                id="ws-brand"
                value={form.brandName}
                onChange={(event) => setForm((current) => ({ ...current, brandName: event.target.value }))}
                placeholder="Saqrih Studio"
                disabled={!canManage}
              />
            </Field>
            <Field label="Support email" htmlFor="ws-email" hint="Where clients can write.">
              <Input
                id="ws-email"
                value={form.supportEmail}
                onChange={(event) =>
                  setForm((current) => ({ ...current, supportEmail: event.target.value }))
                }
                placeholder="help@saqrih.com"
                disabled={!canManage}
              />
            </Field>
          </div>

          <Field label="Logo" hint="PNG or SVG works best. Images only.">
            <div className="flex items-center gap-3">
              {form.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={form.logoUrl}
                  alt="Workspace logo"
                  className="size-12 rounded-[8px] border border-border object-cover"
                />
              ) : (
                <span className="flex size-12 items-center justify-center rounded-[8px] border border-dashed border-border-strong text-[10px] text-muted-foreground">
                  None
                </span>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => void uploadLogo(event.target.files?.[0])}
              />
              <Button
                size="sm"
                variant="secondary"
                disabled={!canManage || uploading}
                onClick={() => fileRef.current?.click()}
              >
                {uploading ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Upload className="size-3.5" aria-hidden />}
                Upload
              </Button>
              {form.logoUrl ? (
                <button
                  type="button"
                  onClick={() => setForm((current) => ({ ...current, logoUrl: '' }))}
                  className="text-[11.5px] text-muted-foreground hover:text-danger"
                >
                  Remove
                </button>
              ) : null}
            </div>
          </Field>

          {canManage ? (
            <Button size="sm" loading={saving} onClick={() => void save()}>
              Save changes
            </Button>
          ) : (
            <p className="text-[12px] text-muted-foreground">Only owners and admins can change these.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Connections</CardTitle>
          <CardDescription>What this workspace can use.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5 text-[12.5px]">
          {[
            { key: 'database', label: 'Database' },
            { key: 'auth', label: 'Login' },
            { key: 'uploads', label: 'Image uploads' },
            { key: 'assistant', label: 'Assistant' },
          ].map((row) => {
            const ready = health?.ready?.[row.key as 'database' | 'auth' | 'uploads' | 'assistant'] ?? false;
            return (
              <div key={row.key} className="flex items-center justify-between">
                <span>{row.label}</span>
                {ready ? (
                  <span className="flex items-center gap-1 text-success">
                    <Check className="size-3" aria-hidden />
                    Ready
                  </span>
                ) : (
                  <span className="text-muted-foreground">Off</span>
                )}
              </div>
            );
          })}
          <p className="pt-2 text-[11.5px] leading-4 text-muted-foreground">
            Keys live in server/.env. A missing key switches off only the feature that needs it.
          </p>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Assistant</CardTitle>
          <CardDescription>
            The Ask button on every screen. It answers with OpenRouter&apos;s free models
            (openrouter/free). The key stays on the server.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3.5">
          <label className="flex items-start gap-2.5">
            <input
              type="checkbox"
              checked={assistantForm.enabled}
              disabled={!canManage}
              onChange={(event) =>
                setAssistantForm((current) => ({ ...current, enabled: event.target.checked }))
              }
              className="mt-0.5 size-3.5 accent-[var(--accent)]"
            />
            <span>
              <span className="block text-[12.5px] font-medium">Show the assistant in this workspace</span>
              <span className="block text-[11.5px] text-muted-foreground">
                When off, the Ask button is hidden for everyone here.
              </span>
            </span>
          </label>

          <div className="grid gap-3 sm:max-w-xs">
            <Field
              label="Messages per month"
              htmlFor="assistant-limit"
              hint="For the whole workspace. Free models cost nothing, but a limit stops runaway use. Use 0 for no limit."
            >
              <Input
                id="assistant-limit"
                type="number"
                min={0}
                value={String(assistantForm.monthlyLimit)}
                disabled={!canManage}
                onChange={(event) =>
                  setAssistantForm((current) => ({ ...current, monthlyLimit: Number(event.target.value) }))
                }
              />
            </Field>
          </div>

          <p className="text-[12px] text-muted-foreground">
            {data?.workspace.settings.assistant?.monthKey
              ? `Used ${data.workspace.settings.assistant.used ?? 0} of ${
                  (data.workspace.settings.assistant.monthlyLimit ?? 300) > 0
                    ? (data.workspace.settings.assistant.monthlyLimit ?? 300)
                    : 'no limit'
                } this month (${data.workspace.settings.assistant.monthKey}).`
              : 'No messages this month yet.'}
          </p>

          {canManage ? (
            <Button size="sm" loading={savingAssistant} onClick={() => void saveAssistant()}>
              Save assistant settings
            </Button>
          ) : (
            <p className="text-[12px] text-muted-foreground">Only owners and admins can change these.</p>
          )}
        </CardContent>
      </Card>

      <SlaCapacityCard canManage={canManage} />
    </div>
  );
}

function AccountSettings() {
  const toast = useToast();
  const { session, refresh } = useSession();
  const [name, setName] = React.useState(session?.user.name ?? '');
  const [jobTitle, setJobTitle] = React.useState(session?.user.jobTitle ?? '');
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [avatarUrl, setAvatarUrl] = React.useState(session?.user.avatarUrl ?? '');
  const fileRef = React.useRef<HTMLInputElement>(null);

  const [passwords, setPasswords] = React.useState({ current: '', next: '' });
  const [passwordError, setPasswordError] = React.useState<string | null>(null);
  const [changing, setChanging] = React.useState(false);

  React.useEffect(() => {
    setName(session?.user.name ?? '');
    setJobTitle(session?.user.jobTitle ?? '');
    setAvatarUrl(session?.user.avatarUrl ?? '');
  }, [session]);

  async function save() {
    if (!name.trim()) {
      toast.error('Your name cannot be empty.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/auth/me', {
        method: 'PATCH',
        noWorkspace: true,
        body: { name: name.trim(), jobTitle: jobTitle.trim() || null, avatarUrl: avatarUrl || null },
      });
      await refresh();
      toast.success('Your profile is saved.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not save it.');
    } finally {
      setSaving(false);
    }
  }

  async function uploadAvatar(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImageOnly(file, 'avatars');
      setAvatarUrl(url);
      toast.success('Picture uploaded. Save to apply it.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'The upload did not finish.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setPasswordError(null);
    if (passwords.next.length < 8) {
      setPasswordError('Use at least 8 characters, with a letter and a number.');
      return;
    }
    setChanging(true);
    try {
      await apiFetch('/api/auth/password', {
        method: 'POST',
        noWorkspace: true,
        body: { currentPassword: passwords.current, newPassword: passwords.next },
      });
      setPasswords({ current: '', next: '' });
      toast.success('Password changed. Other browsers will need to sign in again.');
    } catch (caught) {
      setPasswordError(caught instanceof ApiError ? caught.message : 'We could not change it.');
    } finally {
      setChanging(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>Light, dark, or whatever this computer uses.</CardDescription>
        </CardHeader>
        <CardContent>
          <ThemeChoice />
        </CardContent>
      </Card>

      <PushToggle />

      <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Your profile</CardTitle>
          <CardDescription>How your name appears on comments and work.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3.5">
          <div className="flex items-center gap-3">
            <Avatar name={name || session?.user.name || 'You'} src={avatarUrl} size="lg" />
            <div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => void uploadAvatar(event.target.files?.[0])}
              />
              <Button
                size="sm"
                variant="secondary"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
              >
                {uploading ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Upload className="size-3.5" aria-hidden />}
                Change picture
              </Button>
              {avatarUrl ? (
                <button
                  type="button"
                  onClick={() => setAvatarUrl('')}
                  className="ml-2 text-[11.5px] text-muted-foreground hover:text-danger"
                >
                  Remove
                </button>
              ) : null}
            </div>
          </div>

          <Field label="Name" htmlFor="acc-name">
            <Input id="acc-name" value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label="Role or title" htmlFor="acc-title" hint="Shown next to your name in People.">
            <Input
              id="acc-title"
              value={jobTitle}
              onChange={(event) => setJobTitle(event.target.value)}
              placeholder="Designer, developer, account lead…"
            />
          </Field>
          <Field label="Email" htmlFor="acc-email" hint="Ask an admin if this must change.">
            <Input id="acc-email" value={session?.user.email ?? ''} disabled />
          </Field>

          <Button size="sm" loading={saving} onClick={() => void save()}>
            Save profile
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Password</CardTitle>
          <CardDescription>Use something long. A sentence works well.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={changePassword} className="space-y-3.5">
            <Field label="Current password" htmlFor="pw-current">
              <Input
                id="pw-current"
                type="password"
                autoComplete="current-password"
                value={passwords.current}
                onChange={(event) => setPasswords((current) => ({ ...current, current: event.target.value }))}
              />
            </Field>
            <Field label="New password" htmlFor="pw-next" error={passwordError}>
              <Input
                id="pw-next"
                type="password"
                autoComplete="new-password"
                value={passwords.next}
                onChange={(event) => setPasswords((current) => ({ ...current, next: event.target.value }))}
                invalid={Boolean(passwordError)}
              />
            </Field>
            <Button type="submit" size="sm" variant="secondary" loading={changing}>
              Change password
            </Button>
          </form>
        </CardContent>
      </Card>
      </div>
    </div>
  );
}

function KeySettings({ canManage }: { canManage: boolean }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data, isLoading } = useApiKeys();
  const [creating, setCreating] = React.useState(false);
  const [name, setName] = React.useState('');
  const [token, setToken] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [revoking, setRevoking] = React.useState<{ id: string; name: string } | null>(null);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError('Give the key a name, so you know what it is for.');
      return;
    }
    setError(null);
    try {
      const result = await apiFetch<{ token: string }>('/api/keys', {
        method: 'POST',
        body: { name: name.trim() },
      });
      setToken(result.token);
      setName('');
      await queryClient.invalidateQueries({ queryKey: ['api-keys'] });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'We could not create the key.');
    }
  }

  async function revoke() {
    if (!revoking) return;
    try {
      await apiFetch(`/api/keys/${revoking.id}`, { method: 'DELETE' });
      await queryClient.invalidateQueries({ queryKey: ['api-keys'] });
      toast.success('Key revoked. It stops working now.');
      setRevoking(null);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not revoke it.');
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>API keys</CardTitle>
          <CardDescription>
            For scripts and integrations. Send the key as <code className="font-mono text-[11.5px]">Authorization: Bearer …</code>.
            Keys can read and write work, not people or settings.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <Skeleton className="h-10 w-full" />
          ) : (data?.keys.length ?? 0) === 0 ? (
            <p className="text-[12.5px] text-muted-foreground">No keys yet.</p>
          ) : (
            <ul className="divide-y divide-border/70">
              {data?.keys.map((key) => (
                <li key={key.id} className="flex flex-wrap items-center gap-3 py-2">
                  <KeyRound className="size-4 text-muted-foreground" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-medium">
                      {key.name}
                      {key.revokedAt ? (
                        <span className="ml-1.5 rounded-full bg-danger-soft px-1.5 py-0.5 text-[10px] text-danger">
                          Revoked
                        </span>
                      ) : null}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {key.prefix}… · created {formatDate(key.createdAt)}
                      {key.lastUsedAt ? ` · used ${formatDate(key.lastUsedAt)}` : ''}
                    </p>
                  </div>
                  {canManage && !key.revokedAt ? (
                    <button
                      type="button"
                      onClick={() => setRevoking({ id: key.id, name: key.name })}
                      className="text-[11.5px] text-muted-foreground transition-colors hover:text-danger"
                    >
                      Revoke
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}

          {canManage ? (
            <form onSubmit={create} className="flex flex-wrap items-end gap-2 border-t border-border pt-3">
              <label className="min-w-40 flex-1">
                <span className="mb-1 block text-[11.5px] text-muted-foreground">Name</span>
                <Input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Zapier, a script, CI…"
                  className="h-8"
                  invalid={Boolean(error)}
                />
              </label>
              <Button type="submit" size="sm">
                Create key
              </Button>
            </form>
          ) : (
            <p className="text-[12px] text-muted-foreground">Only owners and admins can manage keys.</p>
          )}
          {error ? <p className="text-[12px] text-danger">{error}</p> : null}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(token)}
        onClose={() => {
          setToken(null);
          setCopied(false);
        }}
        title="Copy your key now"
        description="This is the only time we show it. We keep a hash, not the key."
        size="md"
        footer={
          <Button
            size="sm"
            onClick={() => {
              setToken(null);
              setCopied(false);
            }}
          >
            I saved it
          </Button>
        }
      >
        <div className="space-y-3">
          <p className="break-all rounded-[8px] border border-border bg-surface-muted/60 p-2.5 font-mono text-[12px]">
            {token}
          </p>
          <Button
            size="sm"
            variant="secondary"
            className="w-full"
            onClick={async () => {
              if (!token) return;
              try {
                await navigator.clipboard.writeText(token);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
            {copied ? 'Copied' : 'Copy key'}
          </Button>
        </div>
      </Dialog>

      <ConfirmDialog
        open={Boolean(revoking)}
        onClose={() => setRevoking(null)}
        onConfirm={() => void revoke()}
        title={`Revoke ${revoking?.name ?? 'this key'}?`}
        description="Anything using this key stops working at once. This cannot be undone."
        confirmLabel="Revoke key"
      />
    </div>
  );
}

function DangerSettings({ canManage }: { canManage: boolean }) {
  const { workspace, signOut } = useSession();
  const router = useRouter();
  const toast = useToast();
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [typed, setTyped] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  async function remove() {
    setBusy(true);
    try {
      await apiFetch('/api/workspaces/current', {
        method: 'DELETE',
        body: { confirmName: typed },
      });
      toast.success('Workspace deleted. You are signed out.');
      await signOut();
      router.push('/login');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not delete it.');
      setBusy(false);
    }
  }

  return (
    <Card className="border-danger/25">
      <CardHeader>
        <div className="flex items-center gap-2">
          <ShieldAlert className="size-4 text-danger" aria-hidden />
          <CardTitle>Delete this workspace</CardTitle>
        </div>
        <CardDescription>
          Every client, project, task, ticket and comment in {workspace?.name ?? 'this workspace'} is
          removed. This cannot be undone.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {canManage ? (
          <Button variant="danger" size="sm" onClick={() => setConfirmOpen(true)}>
            <Trash2 className="size-3.5" aria-hidden />
            Delete workspace
          </Button>
        ) : (
          <p className="text-[12.5px] text-muted-foreground">
            Only the workspace owner can delete it.
          </p>
        )}
        <p className="text-[11.5px] leading-4 text-muted-foreground">
          If you only want out, ask an admin to remove your access instead.
        </p>
      </CardContent>

      <Dialog
        open={confirmOpen}
        onClose={() => {
          setConfirmOpen(false);
          setTyped('');
        }}
        title="Delete this workspace?"
        description={`Type "${workspace?.name ?? ''}" to confirm. All work inside will be deleted.`}
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setConfirmOpen(false);
                setTyped('');
              }}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={busy}
              disabled={typed !== (workspace?.name ?? '')}
              onClick={() => void remove()}
            >
              Delete forever
            </Button>
          </>
        }
      >
        <Field label="Workspace name" htmlFor="confirm-name">
          <Input
            id="confirm-name"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            placeholder={workspace?.name ?? ''}
            autoFocus
          />
        </Field>
      </Dialog>
    </Card>
  );
}
