'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Building2, Check, UserPlus, X } from 'lucide-react';
import * as React from 'react';

import { useSession } from '@/components/session-provider';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';
import { ROLE_META } from '@/lib/format';
import { useJoinRequests } from '@/lib/queries';
import type { JoinRequest } from '@/lib/types';

/**
 * Requests to join a workspace, shown on the site.
 * No email is sent: the person accepts or declines right here.
 */
export function JoinRequestsButton() {
  const { refresh, switchWorkspace } = useSession();
  const { data } = useJoinRequests();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState<string | null>(null);

  const requests = data?.requests ?? [];
  if (requests.length === 0) return null;

  async function accept(request: JoinRequest) {
    setBusy(request.id);
    try {
      await apiFetch(`/api/auth/requests/${request.id}/accept`, { method: 'POST', noWorkspace: true });
      await refresh();
      switchWorkspace(request.workspaceId);
      await queryClient.invalidateQueries();
      toast.success(`You joined ${request.workspaceName}.`);
      setOpen(false);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not accept it. Try again.');
    } finally {
      setBusy(null);
    }
  }

  async function decline(request: JoinRequest) {
    setBusy(request.id);
    try {
      await apiFetch(`/api/auth/requests/${request.id}/decline`, { method: 'POST', noWorkspace: true });
      await queryClient.invalidateQueries({ queryKey: ['join-requests'] });
      toast.success(`You declined the request from ${request.workspaceName}.`);
      if (requests.length === 1) setOpen(false);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not decline it. Try again.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative flex size-8 items-center justify-center rounded-[8px] text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
        aria-label={`Requests to join, ${requests.length} waiting`}
        title="People who asked to join a workspace. Accept or decline here."
      >
        <UserPlus className="size-4" aria-hidden />
        <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-accent text-[9px] font-semibold text-accent-foreground ring-2 ring-background">
          {requests.length}
        </span>
      </button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Requests to join"
        description="Someone asked you to join a workspace. Accept to get access right away."
        size="md"
      >
        <ul className="space-y-2.5">
          {requests.map((request) => (
            <li key={request.id} className="rounded-[10px] border border-border bg-surface-muted/30 p-3">
              <div className="flex items-start gap-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-[8px] border border-border bg-surface text-muted-foreground">
                  <Building2 className="size-3.5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium">
                    {request.brandName || request.workspaceName}
                  </p>
                  <p className="mt-0.5 text-[12px] leading-5 text-muted-foreground">
                    {request.invitedByName} asked you to join as{' '}
                    <span className="font-medium text-foreground-soft">
                      {ROLE_META[request.role] ?? request.role}
                    </span>
                    {request.clientName ? ` for ${request.clientName}` : ''}.
                  </p>
                </div>
              </div>
              <div className="mt-2.5 flex justify-end gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  loading={busy === request.id}
                  onClick={() => void decline(request)}
                >
                  <X className="size-3.5" aria-hidden />
                  Decline
                </Button>
                <Button size="sm" loading={busy === request.id} onClick={() => void accept(request)}>
                  <Check className="size-3.5" aria-hidden />
                  Accept
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </Dialog>
    </>
  );
}
