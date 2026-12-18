'use client';

import { CalendarClock, MessageSquare, Ticket } from 'lucide-react';
import Link from 'next/link';

import { Avatar } from '@/components/ui/avatar';
import { Tooltip } from '@/components/ui/tooltip';
import { PriorityPill, SlaPill, StatusPill } from '@/components/work/pills';
import { RowQuickEdit } from '@/components/work/row-quick-edit';
import { dueLabel, isOverdue } from '@/lib/format';
import type { Item } from '@/lib/types';
import { cn } from '@/lib/utils';

/**
 * One line of work. The whole row is the link, so the target is easy to hit.
 * With `selectable`, a checkbox sits before the link for bulk actions.
 * With `editable`, compact status, priority and assignee selects sit at the end (large screens).
 */
export function ItemRow({
  item,
  href,
  selectable = false,
  selected = false,
  onSelect,
  editable = false,
}: {
  item: Item;
  href: string;
  selectable?: boolean;
  selected?: boolean;
  onSelect?: (checked: boolean) => void;
  editable?: boolean;
}) {
  const due = dueLabel(item.dueDate);
  const late = isOverdue(item.dueDate, item.status);

  const link = (
    <Link
      href={href}
      className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 transition-colors hover:bg-surface-muted/70"
    >
      <span className="w-16 shrink-0 font-mono text-[10.5px] text-muted-foreground">{item.reference}</span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          {item.type === 'ticket' ? (
            <Ticket className="size-3 shrink-0 text-muted-foreground" aria-hidden />
          ) : null}
          <span className="truncate text-[13px] font-medium text-foreground">{item.title}</span>
        </span>
        <span className="mt-0.5 flex items-center gap-2 text-[11.5px] text-muted-foreground">
          {item.project ? <span className="truncate">{item.project.name}</span> : null}
          {item.project && item.client ? <span aria-hidden>·</span> : null}
          {item.client ? <span className="truncate">{item.client.name}</span> : null}
          {!item.project && !item.client ? <span>No project</span> : null}
        </span>
      </span>

      {item.fromPortal ? (
        <span className="hidden items-center gap-1 text-[11px] text-muted-foreground sm:flex" title="Raised from the client portal">
          <MessageSquare className="size-3" aria-hidden />
          Portal
        </span>
      ) : null}

      <span
        className={cn(
          'hidden items-center gap-1 text-[11.5px] sm:flex',
          late ? 'text-danger' : due.tone === 'warning' ? 'text-warning' : 'text-muted-foreground',
        )}
      >
        {item.dueDate ? <CalendarClock className="size-3" aria-hidden /> : null}
        {due.text}
      </span>

      {editable ? null : (
        <>
          <SlaPill sla={item.sla} status={item.status} className="hidden lg:inline-flex" />
          <PriorityPill priority={item.priority} withLabel={false} className="hidden sm:inline-block" />
          <StatusPill status={item.status} className="hidden md:inline-flex" />

          {item.assignee ? (
            <Avatar name={item.assignee.name} src={item.assignee.avatarUrl} size="sm" />
          ) : (
            <span
              className="flex size-6 items-center justify-center rounded-full border border-dashed border-border-strong text-[10px] text-muted-foreground"
              title="Nobody is assigned"
            >
              ?
            </span>
          )}
        </>
      )}
    </Link>
  );

  if (!selectable && !editable) return link;

  return (
    <div
      className={cn(
        'flex items-center border-b border-border/70 transition-colors last:border-0',
        selected ? 'bg-accent-soft/50' : 'hover:bg-surface-muted/70',
      )}
    >
      {selectable ? (
        <label className="flex h-full cursor-pointer items-center py-3 pl-3 pr-1">
          <Tooltip label={selected ? 'Unselect this row' : 'Select this row for bulk actions'} side="top">
            <input
              type="checkbox"
              checked={selected}
              onChange={(event) => onSelect?.(event.target.checked)}
              className="size-3.5 cursor-pointer accent-[var(--accent)]"
              aria-label={`Select ${item.reference} ${item.title}`}
            />
          </Tooltip>
        </label>
      ) : null}
      {link}
      {editable ? <RowQuickEdit item={item} /> : null}
    </div>
  );
}
