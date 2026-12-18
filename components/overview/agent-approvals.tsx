'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Check, Sparkles, Undo2, X } from 'lucide-react';
import * as React from 'react';

import { useSession } from '@/components/session-provider';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';
import { useProposals } from '@/lib/queries';
import type { AgentProposal } from '@/lib/types';
import { timeAgo } from '@/lib/utils';

function actionText(action: AgentProposal['actions'][number]): string {
  if (action.label) return action.label;
  const args = action.args ?? {};
  const target = String(args.item ?? args.title ?? '');
  const detail = Object.entries(args)
    .filter(([key]) => key !== 'item' && key !== 'title')
    .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : String(value)}`)
    .join(', ');
  return `${action.tool.replace(/_/g, ' ')}${target ? ` · ${target}` : ''}${detail ? ` (${detail.slice(0, 80)})` : ''}`;
}

/** Agent proposals waiting for a decision, plus 24h undo for applied ones. */
export function AgentApprovals() {
  const { canManage } = useSession();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data } = useProposals();
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const proposals = data?.proposals ?? [];
  const pending = proposals.filter((row) => row.status === 'pending');
  const undoable = proposals.filter(
    (row) =>
      row.status === 'approved' &&
      row.undo &&
      row.appliedAt &&
      Date.now() - new Date(row.appliedAt).getTime() < 24 * 60 * 60 * 1000,
  );
  if (pending.length === 0 && undoable.length === 0) return null;

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['proposals'] }),
      queryClient.invalidateQueries({ queryKey: ['items'] }),
      queryClient.invalidateQueries({ queryKey: ['item'] }),
      queryClient.invalidateQueries({ queryKey: ['overview'] }),
      queryClient.invalidateQueries({ queryKey: ['workspace'] }),
      queryClient.invalidateQueries({ queryKey: ['activity'] }),
    ]);
  }

  async function approve(proposal: AgentProposal) {
    setBusyId(proposal.id);
    try {
      const result = await apiFetch<{ applied: number }>(`/api/agents/proposals/${proposal.id}/approve`, {
        method: 'POST',
      });
      await refresh();
      toast.success(`${proposal.agentName}: ${result.applied} change${result.applied === 1 ? '' : 's'} applied.`, {
        label: 'Undo',
        onClick: () => void undo(proposal.id, true),
      });
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not approve the proposal.');
    } finally {
      setBusyId(null);
    }
  }

  async function dismiss(proposal: AgentProposal) {
    setBusyId(proposal.id);
    try {
      await apiFetch(`/api/agents/proposals/${proposal.id}/dismiss`, { method: 'POST' });
      await refresh();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not dismiss the proposal.');
    } finally {
      setBusyId(null);
    }
  }

  async function undo(id: string, silent = false) {
    setBusyId(id);
    try {
      const result = await apiFetch<{ restored: number }>(`/api/agents/proposals/${id}/undo`, { method: 'POST' });
      await refresh();
      if (!silent) toast.success(`Undone. ${result.restored} change${result.restored === 1 ? '' : 's'} restored.`);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not undo the proposal.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section id="approvals" className="overflow-hidden rounded-[var(--radius)] border border-accent/30 bg-surface shadow-soft">
      <header className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <h2 className="flex items-center gap-2 text-[13.5px] font-semibold">
          <Sparkles className="size-3.5 text-accent" aria-hidden />
          Agent approvals
          {pending.length > 0 ? (
            <span className="rounded-full bg-accent-soft px-1.5 py-0.5 text-[10.5px] font-medium text-accent">
              {pending.length}
            </span>
          ) : null}
        </h2>
      </header>
      <ul className="divide-y divide-border/70">
        {pending.map((proposal) => (
          <li key={proposal.id} className="space-y-2 px-4 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-[13px] font-medium">{proposal.agentName}</p>
              <span className="text-[11px] text-muted-foreground">{timeAgo(proposal.createdAt)}</span>
            </div>
            <p className="text-[12.5px] leading-5 text-foreground-soft">{proposal.summary}</p>
            {proposal.actions.length > 0 ? (
              <ul className="space-y-1 rounded-[8px] border border-border bg-surface-muted/30 px-2.5 py-2 text-[11.5px] text-muted-foreground">
                {proposal.actions.map((action, index) => (
                  <li key={index} className="truncate">
                    {actionText(action)}
                  </li>
                ))}
              </ul>
            ) : null}
            {canManage ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" loading={busyId === proposal.id} onClick={() => void approve(proposal)}>
                  <Check className="size-3.5" aria-hidden />
                  Approve &amp; apply
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busyId === proposal.id}
                  onClick={() => void dismiss(proposal)}
                >
                  <X className="size-3.5" aria-hidden />
                  Dismiss
                </Button>
              </div>
            ) : (
              <p className="text-[11.5px] text-muted-foreground">Only owners and admins can approve.</p>
            )}
          </li>
        ))}
        {undoable.map((proposal) => (
          <li key={proposal.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            <p className="min-w-0 flex-1 text-[12px] text-foreground-soft">
              <span className="font-medium">{proposal.agentName}</span> applied {timeAgo(proposal.appliedAt ?? proposal.createdAt)}
            </p>
            {canManage ? (
              <Button
                size="sm"
                variant="secondary"
                className="h-7"
                loading={busyId === proposal.id}
                onClick={() => void undo(proposal.id)}
              >
                <Undo2 className="size-3.5" aria-hidden />
                Undo
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
