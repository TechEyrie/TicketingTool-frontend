'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Check, Copy } from 'lucide-react';
import * as React from 'react';

import { useClients } from '@/lib/queries';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Select } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { apiFetch, ApiError } from '@/lib/api';
import type { Role } from '@/lib/types';
import { ROLE_META } from '@/lib/format';

type InviteResult = { link: string; token: string; invite: { email: string } };

/**
 * No email is sent. The invite becomes a request the person sees on the site when they sign in.
 * A copyable link is still there for someone who has no account yet.
 */
export function InviteDialog({
  open,
  onClose,
  fixedClient,
  fixedRole,
}: {
  open: boolean;
  onClose: () => void;
  fixedClient?: { id: string; name: string } | null;
  fixedRole?: Role;
}) {
  const queryClient = useQueryClient();
  const { data: clientData } = useClients();

  const [email, setEmail] = React.useState('');
  const [role, setRole] = React.useState<Role>(fixedRole ?? 'member');
  const [clientId, setClientId] = React.useState(fixedClient?.id ?? '');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [result, setResult] = React.useState<InviteResult | null>(null);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setEmail('');
    setRole(fixedRole ?? 'member');
    setClientId(fixedClient?.id ?? '');
    setError(null);
    setResult(null);
    setCopied(false);
  }, [open, fixedRole, fixedClient]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Type a valid email address.');
      return;
    }
    if (role === 'client' && !clientId) {
      setError('Choose which client this person belongs to.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const response = await apiFetch<InviteResult>('/api/members/invites', {
        method: 'POST',
        body: { email: email.trim(), role, clientId: role === 'client' ? clientId : undefined },
      });
      setResult(response);
      await queryClient.invalidateQueries({ queryKey: ['members'] });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'We could not create the invite.');
    } finally {
      setBusy(false);
    }
  }

  const clients = (clientData?.clients ?? []).filter((client) => !client.archivedAt);
  const link = result ? `${window.location.origin}${result.link}` : '';

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Your browser blocked the copy. Select the link and copy it by hand.');
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={result ? 'Request sent' : 'Invite someone'}
      description={
        result
          ? `Request sent to ${result.invite.email}. They will see it when they sign in.`
          : 'No email is sent. They get a request on the site and can accept it there.'
      }
      size="md"
      footer={
        result ? (
          <Button size="sm" onClick={onClose}>
            Done
          </Button>
        ) : (
          <>
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button size="sm" loading={busy} onClick={(event) => void submit(event)}>
              Create invite
            </Button>
          </>
        )
      }
    >
      {result ? (
        <div className="space-y-3">
          <p className="rounded-[8px] border border-accent/30 bg-accent-soft/50 px-3 py-2.5 text-[12.5px] leading-5 text-foreground-soft">
            They see the request the next time they sign in or open the app. They can accept or
            decline it there.
          </p>
          <div className="rounded-[8px] border border-border bg-surface-muted/50 p-2.5">
            <p className="text-[11.5px] text-muted-foreground">
              No account yet? Send this link instead. It works once, for 14 days.
            </p>
            <p className="mt-1 break-all font-mono text-[12px] text-foreground">{link}</p>
          </div>
          <Button size="sm" variant="secondary" className="w-full" onClick={() => void copy()}>
            {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
            {copied ? 'Copied' : 'Copy link'}
          </Button>
          <p className="text-[12px] leading-5 text-muted-foreground">
            A client who joins gets their own portal and sees only their work. Staff can be removed
            from People at any time.
          </p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3.5" noValidate>
          <Field label="Email" htmlFor="invite-email" error={error}>
            <Input
              id="invite-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@company.com"
              invalid={Boolean(error)}
              autoFocus
            />
          </Field>

          {fixedRole ? (
            <p className="rounded-[8px] bg-surface-muted px-3 py-2 text-[12.5px] text-foreground-soft">
              Role: {ROLE_META[fixedRole] ?? fixedRole}
              {fixedClient ? ` · ${fixedClient.name}` : ''}
            </p>
          ) : (
            <>
              <Field label="Role" htmlFor="invite-role">
                <Select
                  id="invite-role"
                  value={role}
                  onChange={(event) => setRole(event.target.value as Role)}
                >
                  <option value="member">Member — sees and does the work</option>
                  <option value="admin">Admin — can also manage people and settings</option>
                  <option value="client">Client — sees only their own work in the portal</option>
                </Select>
              </Field>

              {role === 'client' ? (
                <Field label="Client company" htmlFor="invite-client">
                  <Select
                    id="invite-client"
                    value={clientId}
                    onChange={(event) => setClientId(event.target.value)}
                  >
                    <option value="">Choose a client…</option>
                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              ) : null}
            </>
          )}

          {!fixedRole && role === 'client' && clients.length === 0 ? (
            <p className="text-[12px] leading-5 text-muted-foreground">
              Add a client first. A portal login belongs to a client company.
            </p>
          ) : null}
        </form>
      )}
    </Dialog>
  );
}
