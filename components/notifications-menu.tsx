'use client';

import { useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';

import { useNotifications } from '@/lib/queries';
import { apiFetch } from '@/lib/api';
import { timeAgo } from '@/lib/utils';
import { cn } from '@/lib/utils';

export function NotificationsMenu() {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const { data, isLoading } = useNotifications();

  React.useEffect(() => {
    if (!open) return;
    function onDown(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const unread = data?.unread ?? 0;

  async function markAllRead() {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="relative flex size-8 items-center justify-center rounded-[8px] text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        title="Notifications: mentions, assignments and updates in this workspace"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Bell className="size-4" />
        {unread > 0 ? (
          <span className="absolute right-1.5 top-1.5 flex size-2 items-center justify-center rounded-full bg-accent ring-2 ring-background" />
        ) : null}
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            role="menu"
            className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-[10px] border border-border bg-surface shadow-pop"
            initial={{ opacity: 0, y: -4, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.99 }}
            transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center justify-between border-b border-border px-3 py-2">
              <p className="text-[12.5px] font-medium">Notifications</p>
              {unread > 0 ? (
                <button
                  type="button"
                  onClick={() => void markAllRead()}
                  className="text-[11.5px] text-accent hover:underline"
                >
                  Mark all as read
                </button>
              ) : null}
            </div>

            <div className="max-h-80 overflow-y-auto">
              {isLoading ? (
                <p className="px-3 py-6 text-center text-[12.5px] text-muted-foreground">Loading…</p>
              ) : !data || data.notifications.length === 0 ? (
                <p className="px-4 py-8 text-center text-[12.5px] leading-5 text-muted-foreground">
                  Nothing new. When someone assigns work to you or writes a comment, it shows up here.
                </p>
              ) : (
                <ul>
                  {data.notifications.map((notification) => {
                    const content = (
                      <div
                        className={cn(
                          'border-b border-border/70 px-3 py-2.5 transition-colors last:border-0 hover:bg-surface-muted',
                          !notification.readAt && 'bg-accent-soft/40',
                        )}
                      >
                        <p className="text-[12.5px] font-medium leading-5">{notification.title}</p>
                        {notification.body ? (
                          <p className="mt-0.5 line-clamp-2 text-[12px] leading-4 text-muted-foreground">
                            {notification.body}
                          </p>
                        ) : null}
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {timeAgo(notification.createdAt)}
                        </p>
                      </div>
                    );

                    return (
                      <li key={notification.id}>
                        {notification.href ? (
                          <Link
                            href={notification.href}
                            onClick={() => {
                              setOpen(false);
                              void apiFetch(`/api/notifications/${notification.id}/read`, {
                                method: 'POST',
                              }).then(() =>
                                queryClient.invalidateQueries({ queryKey: ['notifications'] }),
                              );
                            }}
                          >
                            {content}
                          </Link>
                        ) : (
                          content
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
