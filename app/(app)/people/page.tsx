'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Check, Copy, KeyRound, Mail, UserPlus, Users } from 'lucide-react';
import * as React from 'react';

import { InviteDialog } from '@/components/people/invite-dialog';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Select } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { useSession } from '@/components/session-provider';
import { useMembers, usePasswordResetRequests } from '@/lib/queries';
import { apiFetch, ApiError } from '@/lib/api';
import { formatDate, ROLE_META } from '@/lib/format';
import { timeAgo } from '@/lib/utils';
import type { Role } from '@/lib/types';

export default function PeoplePage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { canManage, session } = useSession();
  const { data, isLoading } = useMembers();
  const { data: resetData } = usePasswordResetRequests();
  const [inviting, setInviting] = React.useState(false);
  const [removing, setRemoving] = React.useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [resetBusy, setResetBusy] = React.useState<string | null>(null);
  const [resetLink, setResetLink] = React.useState<{ link: string; email: string; name: string } | null>(null);
  const [copied, setCopied] = React.useState(false);

  async function makeResetLink(body: { userId?: string; requestId?: string }) {
    setResetBusy(body.requestId ?? body.userId ?? 'busy');
    try {
      const result = await apiFetch<{ link: string; email: string; name: string }>('/api/password-resets', {
        method: 'POST',
        body,
      });
      setCopied(false);
      setResetLink({ link: `${window.location.origin}${result.link}`, email: result.email, name: result.name });
      await queryClient.invalidateQueries({ queryKey: ['password-resets'] });
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not make the link. Try again.');
    } finally {
      setResetBusy(null);
    }
  }

  async function dismissReset(id: string) {
    setResetBusy(id);
    try {
      await apiFetch(`/api/password-resets/requests/${id}`, { method: 'DELETE' });
      await queryClient.invalidateQueries({ queryKey: ['password-resets'] });
      toast.success('Request dismissed.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not dismiss it. Try again.');
    } finally {
      setResetBusy(null);
    }
  }

  async function copyResetLink() {
    if (!resetLink) return;
    try {
      await navigator.clipboard.writeText(resetLink.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Your browser blocked the copy. Select the link and copy it by hand.');
    }
  }

  async function changeRole(memberId: string, role: Role) {
    setBusy(memberId);
    try {
      await apiFetch(`/api/members/${memberId}`, { method: 'PATCH', body: { role } });
      await queryClient.invalidateQueries({ queryKey: ['members'] });
      toast.success('Role changed. It applies on their next request.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not change the role.');
    } finally {
      setBusy(null);
    }
  }

  async function removeMember() {
    if (!removing) return;
    try {
      await apiFetch(`/api/members/${removing.id}`, { method: 'DELETE' });
      await queryClient.invalidateQueries({ queryKey: ['members'] });
      toast.success(`${removing.name} was removed from the workspace.`);
      setRemoving(null);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not remove them.');
    }
  }

  async function cancelInvite(id: string) {
    try {
      await apiFetch(`/api/members/invites/${id}`, { method: 'DELETE' });
      await queryClient.invalidateQueries({ queryKey: ['members'] });
      toast.success('Invite cancelled. The request and its link no longer work.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not cancel it.');
    }
  }

  const staff = (data?.members ?? []).filter((member) => member.role !== 'client');
  const clients = (data?.members ?? []).filter((member) => member.role === 'client');

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold tracking-[-0.02em]">People</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Your team, and the clients who can sign in to the portal.
          </p>
        </div>
        {canManage ? (
          <Button size="sm" onClick={() => setInviting(true)}>
            <UserPlus className="size-3.5" aria-hidden />
            Invite someone
          </Button>
        ) : null}
      </header>

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : (
        <>
          {canManage && (resetData?.requests.length ?? 0) > 0 ? (
            <Card className="border-warning/30">
              <CardHeader>
                <CardTitle>Password reset requests · {resetData?.requests.length}</CardTitle>
              </CardHeader>
              <CardContent className="p-0 sm:p-0">
                <ul className="divide-y divide-border/70">
                  {resetData?.requests.map((row) => (
                    <li key={row.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                      <span className="flex size-8 items-center justify-center rounded-full bg-warning-soft text-warning">
                        <KeyRound className="size-3.5" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium">{row.name ?? 'A member'}</p>
                        <p className="truncate text-[11.5px] text-muted-foreground">
                          {row.email} · asked {timeAgo(row.createdAt)}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        className="h-7"
                        loading={resetBusy === row.id}
                        onClick={() => void makeResetLink({ requestId: row.id })}
                      >
                        Create reset link
                      </Button>
                      <button
                        type="button"
                        disabled={resetBusy === row.id}
                        onClick={() => void dismissReset(row.id)}
                        className="text-[11.5px] text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
                      >
                        Dismiss
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="border-t border-border/70 px-4 py-2 text-[11.5px] leading-4 text-muted-foreground">
                  No email is sent. Copy the link and send it to the person yourself.
                </p>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Team · {staff.length}</CardTitle>
            </CardHeader>
            <CardContent className="p-0 sm:p-0">
              <ul className="divide-y divide-border/70">
                {staff.map((member) => (
                  <li key={member.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                    <Avatar name={member.user.name} src={member.user.avatarUrl} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">
                        {member.user.name}
                        {member.user.id === session?.user.id ? (
                          <span className="ml-1.5 text-[11px] text-muted-foreground">(you)</span>
                        ) : null}
                      </p>
                      <p className="truncate text-[11.5px] text-muted-foreground">
                        {member.user.email}
                        {member.title ? ` · ${member.title}` : ''}
                      </p>
                    </div>

                    {canManage && member.role !== 'owner' ? (
                      <Select
                        value={member.role}
                        onChange={(event) => void changeRole(member.id, event.target.value as Role)}
                        disabled={busy === member.id}
                        className="h-7 w-24 text-[11.5px]"
                        aria-label={`Role of ${member.user.name}`}
                      >
                        <option value="admin">Admin</option>
                        <option value="member">Member</option>
                        <option value="client">Client</option>
                      </Select>
                    ) : (
                      <span className="text-[11.5px] font-medium text-muted-foreground">
                        {ROLE_META[member.role] ?? member.role}
                      </span>
                    )}

                    {canManage && member.user.id !== session?.user.id ? (
                      <button
                        type="button"
                        disabled={resetBusy === member.user.id}
                        onClick={() => void makeResetLink({ userId: member.user.id })}
                        className="text-[11.5px] text-muted-foreground transition-colors hover:text-accent disabled:opacity-50"
                      >
                        Reset link
                      </button>
                    ) : null}

                    {canManage && member.role !== 'owner' && member.user.id !== session?.user.id ? (
                      <button
                        type="button"
                        onClick={() => setRemoving({ id: member.id, name: member.user.name })}
                        className="text-[11.5px] text-muted-foreground transition-colors hover:text-danger"
                      >
                        Remove
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Client portal · {clients.length}</CardTitle>
            </CardHeader>
            <CardContent className="p-0 sm:p-0">
              {clients.length === 0 ? (
                <div className="px-4 py-6 text-center">
                  <Users className="mx-auto size-5 text-muted-foreground" aria-hidden />
                  <p className="mt-2 text-[12.5px] leading-5 text-muted-foreground">
                    No client logins yet. Invite a client from their page or with the button above.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-border/70">
                  {clients.map((member) => (
                    <li key={member.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                      <Avatar name={member.user.name} src={member.user.avatarUrl} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium">{member.user.name}</p>
                        <p className="truncate text-[11.5px] text-muted-foreground">
                          {member.user.email} · {member.clientName ?? 'No client linked'}
                        </p>
                      </div>
                      {canManage ? (
                        <button
                          type="button"
                          onClick={() => setRemoving({ id: member.id, name: member.user.name })}
                          className="text-[11.5px] text-muted-foreground transition-colors hover:text-danger"
                        >
                          Remove
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {data && data.invites.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Invitations sent · {data.invites.length}</CardTitle>
              </CardHeader>
              <CardContent className="p-0 sm:p-0">
                <ul className="divide-y divide-border/70">
                  {data.invites.map((invite) => (
                    <li key={invite.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                      <span className="flex size-8 items-center justify-center rounded-full bg-surface-muted text-muted-foreground">
                        <Mail className="size-3.5" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px]">{invite.email}</p>
                        <p className="text-[11.5px] text-muted-foreground">
                          {ROLE_META[invite.role] ?? invite.role} · expires {formatDate(invite.expiresAt)}
                        </p>
                      </div>
                      {canManage ? (
                        <button
                          type="button"
                          onClick={() => void cancelInvite(invite.id)}
                          className="text-[11.5px] text-muted-foreground transition-colors hover:text-danger"
                        >
                          Cancel
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}
        </>
      )}

      <p className="text-[12px] leading-5 text-muted-foreground">
        Invites are requests now, not emails. The person sees the request on the site when they sign
        in and can accept or decline it. A copyable link still works once, for 14 days, for someone
        who has no account yet.
      </p>

      <InviteDialog open={inviting} onClose={() => setInviting(false)} />

      <Dialog
        open={Boolean(resetLink)}
        onClose={() => setResetLink(null)}
        title="Password reset link"
        description="Copy this link and send it to the person. It works once, for 24 hours."
        size="md"
        footer={
          <Button size="sm" onClick={() => setResetLink(null)}>
            Done
          </Button>
        }
      >
        {resetLink ? (
          <div className="space-y-3">
            <div className="rounded-[8px] border border-border bg-surface-muted/50 p-2.5">
              <p className="text-[11.5px] text-muted-foreground">
                Reset link for {resetLink.name} ({resetLink.email})
              </p>
              <p className="mt-1 break-all font-mono text-[12px] text-foreground">{resetLink.link}</p>
            </div>
            <Button size="sm" variant="secondary" className="w-full" onClick={() => void copyResetLink()}>
              {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
              {copied ? 'Copied' : 'Copy link'}
            </Button>
            <p className="text-[12px] leading-5 text-muted-foreground">
              The person opens the link on the site and chooses a new password. Older reset links
              stop working. No email is sent.
            </p>
          </div>
        ) : null}
      </Dialog>
      <ConfirmDialog
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        onConfirm={() => void removeMember()}
        title={`Remove ${removing?.name ?? 'this person'}?`}
        description="They lose access to this workspace at once. Their comments and history stay."
        confirmLabel="Remove access"
      />
    </div>
  );
}
