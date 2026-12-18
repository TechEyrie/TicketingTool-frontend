'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';

import { useQueryClient } from '@tanstack/react-query';

import { Avatar } from '@/components/ui/avatar';
import { useToast } from '@/components/ui/toast';
import { PriorityPill } from '@/components/work/pills';
import { apiFetch, ApiError } from '@/lib/api';
import { dueLabel, statusMeta, TASK_STATUSES } from '@/lib/format';
import type { Item } from '@/lib/types';
import { cn } from '@/lib/utils';

/** Our own drag type, so a link drag can never be mistaken for a card. */
const DRAG_TYPE = 'application/x-saqrih-item';

/**
 * The board. Drag a card to another column to change its status.
 * The keyboard gets buttons too, so a mouse is not required.
 */
export function TaskBoard({
  items,
  onNewTask,
}: {
  items: Item[];
  onNewTask?: (status: string) => void;
}) {
  const reduced = useReducedMotion();
  const toast = useToast();
  const [dragging, setDragging] = React.useState<string | null>(null);
  const [over, setOver] = React.useState<string | null>(null);
  const [moving, setMoving] = React.useState<string | null>(null);
  const queryClient = useQueryClient();

  const columns = React.useMemo(() => {
    return TASK_STATUSES.map((status) => ({
      status,
      label: statusMeta(status).label,
      items: items.filter((item) => item.status === status),
    }));
  }, [items]);

  async function move(item: Item, status: string) {
    if (item.status === status) return;
    setMoving(item.id);
    try {
      await apiFetch(`/api/items/${item.id}`, { method: 'PATCH', body: { status } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['items'] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
      ]);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'That move did not save. Try again.');
    } finally {
      setMoving(null);
    }
  }

  return (
    <div className="grid gap-3 overflow-x-auto pb-2 sm:grid-cols-2 xl:grid-cols-5">
      {columns.map((column) => (
        <section
          key={column.status}
          onDragOver={(event) => {
            event.preventDefault();
            event.dataTransfer.dropEffect = 'move';
            setOver(column.status);
          }}
          onDragLeave={(event) => {
            // Moving over a child fires leave on the column. Only clear when we really left.
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setOver((current) => (current === column.status ? null : current));
            }
          }}
          onDrop={(event) => {
            event.preventDefault();
            setOver(null);
            const data = event.dataTransfer;
            const id = data.getData(DRAG_TYPE) || data.getData('text/plain');
            const item = items.find((entry) => entry.id === id);
            if (item) void move(item, column.status);
          }}
          className={cn(
            'flex min-h-40 flex-col rounded-[var(--radius)] border bg-surface-muted/40 transition-colors',
            over === column.status ? 'border-accent/50 bg-accent-soft/40' : 'border-border',
          )}
        >
          <header className="flex items-center justify-between px-2.5 py-2">
            <h3 className="text-[12px] font-medium text-foreground-soft">
              {column.label}
              <span className="tabular ml-1.5 text-[11px] text-muted-foreground">{column.items.length}</span>
            </h3>
            {onNewTask ? (
              <button
                type="button"
                onClick={() => onNewTask(column.status)}
                className="rounded-[5px] p-1 text-muted-foreground transition-colors hover:bg-surface hover:text-foreground"
                aria-label={`Add a task to ${column.label}`}
              >
                <Plus className="size-3.5" />
              </button>
            ) : null}
          </header>

          <div className="flex-1 space-y-2 px-2 pb-2">
            {column.items.length === 0 ? (
              <p className="rounded-[8px] border border-dashed border-border-strong px-2 py-4 text-center text-[11.5px] text-muted-foreground">
                Empty
              </p>
            ) : (
              column.items.map((item) => {
                const due = dueLabel(item.dueDate);
                return (
                  <motion.article
                    key={item.id}
                    layout={!reduced}
                    draggable
                    onDragStart={(event) => {
                      const data = (event as unknown as DragEvent).dataTransfer;
                      if (!data) return;
                      setDragging(item.id);
                      data.effectAllowed = 'move';
                      data.setData(DRAG_TYPE, item.id);
                      data.setData('text/plain', item.id);
                    }}
                    onDragEnd={() => setDragging(null)}
                    className={cn(
                      'group cursor-grab rounded-[8px] border border-border bg-surface p-2.5 shadow-soft transition-shadow active:cursor-grabbing',
                      dragging === item.id && 'opacity-50',
                      moving === item.id && 'opacity-60',
                    )}
                  >
                    {/* Links are draggable by default. Turn that off so the card is the drag source. */}
                    <Link href={`/tasks/${item.id}`} draggable={false} className="block">
                      <p className="line-clamp-2 text-[12.5px] font-medium leading-5">{item.title}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        <span className="font-mono">{item.reference}</span>
                        {due.text ? <span>· {due.text}</span> : null}
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <PriorityPill priority={item.priority} withLabel={false} />
                          {item.project ? (
                            <span className="max-w-24 truncate text-[10.5px] text-muted-foreground">
                              {item.project.name}
                            </span>
                          ) : null}
                        </div>
                        {item.assignee ? (
                          <Avatar name={item.assignee.name} src={item.assignee.avatarUrl} size="xs" />
                        ) : (
                          <span className="size-5 rounded-full border border-dashed border-border-strong" />
                        )}
                      </div>
                    </Link>

                    <div className="mt-2 hidden gap-1 group-hover:flex">
                      {TASK_STATUSES.filter((status) => status !== item.status).map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => void move(item, status)}
                          className="rounded border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground transition-colors hover:border-accent/40 hover:text-accent"
                          title={`Move to ${statusMeta(status).label}`}
                        >
                          {statusMeta(status).label}
                        </button>
                      ))}
                    </div>
                  </motion.article>
                );
              })
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
