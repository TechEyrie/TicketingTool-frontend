'use client';

import { useRouter } from 'next/navigation';
import * as React from 'react';

import { useSession } from '@/components/session-provider';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';
import type { Session } from '@/lib/types';

/** Must match MAX_OWNED_WORKSPACES in server/src/controllers/workspace.controller.ts. */
export const MAX_OWNED_WORKSPACES = 5;

/** Make another workspace. The server allows 5 that the person owns. */
export function WorkspaceDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const { workspaces, refresh, switchWorkspace } = useSession();
  const [name, setName] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const owned = workspaces.filter((entry) => entry.role === 'owner').length;
  const atLimit = owned >= MAX_OWNED_WORKSPACES;

  React.useEffect(() => {
    if (!open) return;
    setName('');
    setError(null);
  }, [open]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const clean = name.trim();
    if (!clean) {
      setError('Give the workspace a name.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await apiFetch<Session>('/api/workspaces', {
        method: 'POST',
        body: { name: clean },
        noWorkspace: true,
      });
      await refresh();
      if (result.createdWorkspaceId) switchWorkspace(result.createdWorkspaceId);
      router.refresh();
      toast.success(`Workspace "${clean}" is ready.`);
      onClose();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'We could not create the workspace. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="New workspace"
      description="A separate place for another team, brand or client group. Nothing is shared with your other workspaces."
      size="sm"
      footer={
        atLimit ? (
          <Button size="sm" variant="secondary" onClick={onClose}>
            Close
          </Button>
        ) : (
          <>
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button size="sm" loading={busy} onClick={(event) => void create(event)}>
              Create workspace
            </Button>
          </>
        )
      }
    >
      {atLimit ? (
        <p className="rounded-[8px] border border-warning/25 bg-warning-soft px-3 py-2 text-[12.5px] leading-5 text-warning">
          You own {owned} of {MAX_OWNED_WORKSPACES} workspaces, which is the limit. Delete one you no
          longer need, then try again.
        </p>
      ) : (
        <form onSubmit={create} noValidate>
          <Field
            label="Workspace name"
            htmlFor="new-workspace-name"
            error={error ?? undefined}
            hint={`You own ${owned} of ${MAX_OWNED_WORKSPACES} workspaces. This one counts as one more.`}
          >
            <Input
              id="new-workspace-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              invalid={Boolean(error)}
              placeholder="Second studio"
              maxLength={80}
              autoFocus
            />
          </Field>
        </form>
      )}
    </Dialog>
  );
}
