'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Copy, Link2, Mail, Pencil, Phone, Plus, UserPlus, Users } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import * as React from 'react';

import { ClientDialog } from '@/components/clients/client-dialog';
import { InviteDialog } from '@/components/people/invite-dialog';
import { NewItemDialog } from '@/components/work/new-item-dialog';
import { ItemRow } from '@/components/work/item-row';
import { ProjectStatusPill } from '@/components/work/pills';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';
import { useClient, useItems } from '@/lib/queries';
import { formatDate, formatShortDate, statusMeta } from '@/lib/format';
import type { Client, ClientHealth } from '@/lib/types';

export default function ClientDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';
  const { data, isLoading, isError } = useClient(id);
  const { data: work } = useItems({ clientId: id, sort: 'due' });
  const [editing, setEditing] = React.useState(false);
  const [inviting, setInviting] = React.useState(false);
  const [creating, setCreating] = React.useState(false);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-52" />
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-[var(--radius)] border border-border bg-surface p-6 text-center">
        <p className="text-[14px] font-semibold">We could not open this client</p>
        <Link href="/clients" className="mt-3 inline-block text-[13px] font-medium text-accent hover:underline">
          Back to clients
        </Link>
      </div>
    );
  }

  const { client, projects, portalPeople } = data;
  const items = work?.items ?? [];

  return (
    <div className="space-y-5">
      <Link
        href="/clients"
        className="inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        All clients
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-[21px] font-semibold tracking-[-0.025em]">{client.name}</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Client since {formatDate(client.createdAt)} · {portalPeople} portal login
            {portalPeople === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
            <Pencil className="size-3.5" aria-hidden />
            Edit
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setInviting(true)}>
            <UserPlus className="size-3.5" aria-hidden />
            Invite to portal
          </Button>
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus className="size-3.5" aria-hidden />
            New task
          </Button>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Projects</CardTitle>
              <Link href={`/projects?client=${client.id}`} className="text-[12px] text-accent hover:underline">
                See all
              </Link>
            </CardHeader>
            <CardContent>
              {projects.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="No projects yet"
                  description="A project groups the work you do for this client."
                  className="border-0 bg-transparent py-6"
                  action={
                    <Link href="/projects" className="text-[12.5px] font-medium text-accent hover:underline">
                      Create a project
                    </Link>
                  }
                />
              ) : (
                <ul className="divide-y divide-border/70">
                  {projects.map((project) => (
                    <li key={project.id}>
                      <Link
                        href={`/projects/${project.id}`}
                        className="-mx-2 flex items-center gap-3 rounded-[6px] px-2 py-2 transition-colors hover:bg-surface-muted/60"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium">{project.name}</span>
                          <span className="block truncate text-[11.5px] text-muted-foreground">
                            {project.summary || 'No summary'}
                          </span>
                        </span>
                        {project.dueDate ? (
                          <span className="hidden text-[11.5px] text-muted-foreground sm:block">
                            {formatShortDate(project.dueDate)}
                          </span>
                        ) : null}
                        <ProjectStatusPill status={project.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Work for this client</CardTitle>
              <span className="text-[11.5px] text-muted-foreground">{items.length} item(s)</span>
            </CardHeader>
            <CardContent className="p-0 sm:p-0">
              {items.length === 0 ? (
                <p className="px-4 py-6 text-center text-[12.5px] text-muted-foreground">
                  Nothing yet. Tasks and tickets for this client will show here.
                </p>
              ) : (
                <div>
                  {items.slice(0, 12).map((item) => (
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
              <CardTitle>Contact</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-[12.5px]">
              <div>
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Person</p>
                <p className="mt-0.5">{client.contactName ?? 'Not set'}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Email</p>
                {client.contactEmail ? (
                  <a
                    href={`mailto:${client.contactEmail}`}
                    className="mt-0.5 flex items-center gap-1.5 text-accent hover:underline"
                  >
                    <Mail className="size-3" aria-hidden />
                    {client.contactEmail}
                  </a>
                ) : (
                  <p className="mt-0.5 text-muted-foreground">Not set</p>
                )}
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Phone</p>
                {client.phone ? (
                  <p className="mt-0.5 flex items-center gap-1.5">
                    <Phone className="size-3" aria-hidden />
                    {client.phone}
                  </p>
                ) : (
                  <p className="mt-0.5 text-muted-foreground">Not set</p>
                )}
              </div>
              {client.website ? (
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Website</p>
                  <p className="mt-0.5 truncate">{client.website}</p>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {data.health ? <HealthCard health={data.health} /> : null}

          {client.notes ? (
            <Card>
              <CardHeader>
                <CardTitle>Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-[12.5px] leading-5 text-foreground-soft">
                  {client.notes}
                </p>
              </CardContent>
            </Card>
          ) : null}

          <GuestLinkCard client={client} />

          <Card>
            <CardHeader>
              <CardTitle>At a glance</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5 text-[12.5px]">
              {Object.entries(data.counts).length === 0 ? (
                <p className="text-muted-foreground">No work yet.</p>
              ) : (
                Object.entries(data.counts).map(([status, count]) => (
                  <div key={status} className="flex items-center justify-between">
                    <span className="text-muted-foreground">{statusMeta(status).label}</span>
                    <span className="tabular font-medium">{count}</span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </aside>
      </div>

      <ClientDialog open={editing} onClose={() => setEditing(false)} client={client} />
      <InviteDialog
        open={inviting}
        onClose={() => setInviting(false)}
        fixedRole="client"
        fixedClient={{ id: client.id, name: client.name }}
      />
      <NewItemDialog
        open={creating}
        onClose={() => setCreating(false)}
        defaultType="task"
        lockedType
      />
    </div>
  );
}

function HealthCard({ health }: { health: ClientHealth }) {
  const tone =
    health.level === 'at_risk'
      ? 'bg-danger-soft text-danger'
      : health.level === 'watch'
        ? 'bg-warning-soft text-warning'
        : 'bg-success-soft text-success';
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Client health</CardTitle>
        <span className={`tabular rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone}`}>{health.score}/100</span>
      </CardHeader>
      <CardContent className="space-y-2.5 text-[12px]">
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Signals</p>
        {health.reasons.length > 0 ? (
          <ul className="list-disc space-y-1 pl-4 text-[12px] text-foreground-soft">
            {health.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">Everything looks healthy.</p>
        )}
        <div className="rounded-[8px] border border-border bg-surface-muted/30 px-2.5 py-2">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Next step</p>
          <p className="mt-0.5 text-[12px]">{health.nextStep}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function GuestLinkCard({ client }: { client: Client }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [busy, setBusy] = React.useState(false);
  const [link, setLink] = React.useState<{ url: string; expiresAt: string } | null>(null);
  const [copied, setCopied] = React.useState(false);

  const linkInfo = client.guestLink;

  async function create() {
    setBusy(true);
    try {
      const result = await apiFetch<{ token: string; path: string; expiresAt: string }>(
        `/api/clients/${client.id}/guest-link`,
        { method: 'POST', body: { expiresInDays: 30 } },
      );
      setLink({ url: `${window.location.origin}${result.path}`, expiresAt: result.expiresAt });
      setCopied(false);
      await queryClient.invalidateQueries({ queryKey: ['client'] });
      await queryClient.invalidateQueries({ queryKey: ['clients'] });
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not create the link.');
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    setBusy(true);
    try {
      await apiFetch(`/api/clients/${client.id}/guest-link`, { method: 'DELETE' });
      await queryClient.invalidateQueries({ queryKey: ['client'] });
      await queryClient.invalidateQueries({ queryKey: ['clients'] });
      toast.success('Guest link turned off.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not turn off the link.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Link2 className="size-3.5 text-muted-foreground" aria-hidden />
          Guest link
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2.5 text-[12px]">
        <p className="leading-5 text-muted-foreground">
          A read-only progress page for this client. No sign-in needed. The link is shown once when created.
        </p>
        {linkInfo?.active ? (
          <p className="text-[11.5px] text-success">
            Active until {formatDate(linkInfo.expiresAt)} (created {formatDate(linkInfo.createdAt)}).
          </p>
        ) : (
          <p className="text-[11.5px] text-muted-foreground">No active link.</p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" className="h-7" loading={busy} onClick={() => void create()}>
            {linkInfo?.active ? 'New link' : 'Create link'}
          </Button>
          {linkInfo?.active ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void revoke()}
              className="text-[11.5px] text-muted-foreground hover:text-danger"
            >
              Turn off
            </button>
          ) : null}
        </div>
      </CardContent>

      <Dialog
        open={Boolean(link)}
        onClose={() => setLink(null)}
        title="Copy the guest link now"
        description="It is not shown again. Creating a new link replaces this one."
        size="md"
        footer={
          <Button size="sm" onClick={() => setLink(null)}>
            I copied it
          </Button>
        }
      >
        <div className="space-y-3">
          <p className="break-all rounded-[8px] border border-border bg-surface-muted/60 p-2.5 font-mono text-[11.5px]">
            {link?.url}
          </p>
          {link ? <p className="text-[11.5px] text-muted-foreground">Expires {formatDate(link.expiresAt)}.</p> : null}
          <Button
            size="sm"
            variant="secondary"
            className="w-full"
            onClick={async () => {
              if (!link) return;
              try {
                await navigator.clipboard.writeText(link.url);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? <Link2 className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
            {copied ? 'Copied' : 'Copy link'}
          </Button>
        </div>
      </Dialog>
    </Card>
  );
}
