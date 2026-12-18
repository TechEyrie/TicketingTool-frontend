'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, LogOut, Settings, UserRound } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';

import { useSession } from '@/components/session-provider';
import { Avatar } from '@/components/ui/avatar';
import { ROLE_META } from '@/lib/format';

export function UserMenu() {
  const { session, workspace, signOut } = useSession();
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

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

  if (!session) return null;
  const user = session.user;

  return (
    <div className="relative ml-1" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-full p-0.5 transition-colors hover:bg-surface-muted"
      >
        <Avatar name={user.name} src={user.avatarUrl} size="sm" />
        <ChevronDown className="mr-1 size-3.5 text-muted-foreground" aria-hidden />
        <span className="sr-only">Your account</span>
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            role="menu"
            className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-[10px] border border-border bg-surface shadow-pop"
            initial={{ opacity: 0, y: -4, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.99 }}
            transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="border-b border-border px-3 py-2.5">
              <p className="truncate text-[13px] font-medium">{user.name}</p>
              <p className="truncate text-[12px] text-muted-foreground">{user.email}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {workspace ? `${ROLE_META[workspace.role] ?? workspace.role} in ${workspace.name}` : ''}
              </p>
            </div>

            <div className="py-1">
              <MenuLink href="/settings?tab=account" icon={UserRound} label="Your profile" onClose={() => setOpen(false)} />
              <MenuLink href="/settings" icon={Settings} label="Workspace settings" onClose={() => setOpen(false)} />
            </div>

            <div className="border-t border-border py-1">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  void signOut();
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] text-foreground-soft transition-colors hover:bg-surface-muted hover:text-foreground"
              >
                <LogOut className="size-3.5" aria-hidden />
                Sign out
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function MenuLink({
  href,
  icon: Icon,
  label,
  onClose,
}: {
  href: string;
  icon: typeof UserRound;
  label: string;
  onClose: () => void;
}) {
  return (
    <Link
      href={href}
      role="menuitem"
      onClick={onClose}
      className="flex items-center gap-2 px-3 py-1.5 text-[13px] text-foreground-soft transition-colors hover:bg-surface-muted hover:text-foreground"
    >
      <Icon className="size-3.5" aria-hidden />
      {label}
    </Link>
  );
}
