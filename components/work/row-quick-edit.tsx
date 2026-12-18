'use client';

import { useQueryClient } from '@tanstack/react-query';
import * as React from 'react';

import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';
import { PRIORITY_META, TASK_STATUSES, TICKET_STATUSES, statusMeta } from '@/lib/format';
import { invalidateWork, usePeople } from '@/lib/queries';
import type { Item, Priority } from '@/lib/types';

const SELECT =
  'h-7 max-w-32 cursor-pointer rounded-[7px] border border-border bg-surface px-1.5 text-[11.5px] text-foreground-soft transition-colors hover:border-border-strong focus:border-accent focus:outline-none disabled:opacity-50';

/**
 * Status, priority and assignee straight in the list row.
 * Saves with the normal PATCH route and offers Undo for a few seconds.
 */
export function RowQuickEdit({ item }: { item: Item }) {
  const { data: peopleData } = usePeople();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [busy, setBusy] = React.useState(false);
  const statuses = item.type === 'ticket' ? TICKET_STATUSES : TASK_STATUSES;

  async function save(patch: Record<string, unknown>, undo: Record<string, unknown>, message: string) {
    if (busy) return;
    setBusy(true);
    try {
      await apiFetch(`/api/items/${item.id}`, { method: 'PATCH', body: patch });
      await invalidateWork(queryClient);
      toast.success(message, {
        label: 'Undo',
        onClick: () => {
          void apiFetch(`/api/items/${item.id}`, { method: 'PATCH', body: undo })
            .then(() => invalidateWork(queryClient))
            .catch((caught: unknown) =>
              toast.error(caught instanceof ApiError ? caught.message : 'We could not undo that.'),
            );
        },
      });
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'That change did not save. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="hidden shrink-0 items-center gap-1.5 pr-3 lg:flex">
      <select
        aria-label={`Change status of ${item.reference}`}
        title="Change status"
        value={item.status}
        disabled={busy}
        onChange={(event) =>
          void save(
            { status: event.target.value },
            { status: item.status },
            `${item.reference} moved to ${statusMeta(event.target.value).label}.`,
          )
        }
        className={SELECT}
      >
        {statuses.map((status) => (
          <option key={status} value={status}>
            {statusMeta(status).label}
          </option>
        ))}
      </select>

      <select
        aria-label={`Change priority of ${item.reference}`}
        title="Change priority"
        value={item.priority}
        disabled={busy}
        onChange={(event) =>
          void save(
            { priority: event.target.value },
            { priority: item.priority },
            `${item.reference} priority is ${PRIORITY_META[event.target.value as Priority]?.label ?? event.target.value}.`,
          )
        }
        className={SELECT}
      >
        {Object.entries(PRIORITY_META).map(([value, meta]) => (
          <option key={value} value={value}>
            {meta.label}
          </option>
        ))}
      </select>

      <select
        aria-label={`Assign ${item.reference} to a person`}
        title="Assign to a person"
        value={item.assigneeId ?? ''}
        disabled={busy}
        onChange={(event) => {
          const id = event.target.value || null;
          const name = peopleData?.people.find((person) => person.id === id)?.name;
          void save(
            { assigneeId: id },
            { assigneeId: item.assigneeId },
            name ? `${item.reference} assigned to ${name}.` : `${item.reference} is unassigned.`,
          );
        }}
        className={SELECT}
      >
        <option value="">Nobody</option>
        {(peopleData?.people ?? []).map((person) => (
          <option key={person.id} value={person.id}>
            {person.name}
          </option>
        ))}
      </select>
    </div>
  );
}
