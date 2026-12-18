'use client';

import { LayoutDashboard, LogOut, Plus, Ticket } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import * as React from 'react';

import { AssistantPanel } from '@/components/assistant/assistant-panel';
import { Brand } from '@/components/brand';
import { JoinRequestsButton } from '@/components/join-requests';
import { LiveStatus } from '@/components/live-status';
import { useSession } from '@/components/session-provider';
import { ThemeToggle } from '@/components/theme-toggle';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

const nav = [
  { label: 'Overview', href: '/portal', icon: LayoutDashboard },
  { label: 'Projects', href: '/portal/projects', icon: LayoutDashboard },
  { label: 'Requests', href: '/portal/requests', icon: Ticket },
];

/** The client's own space. No team navigation, no other client's work. */
export default function PortalLayout({ children }: { children: React.ReactNode }) {
  const { session, workspace, loading, isClient, signOut } = useSession();
  const pathname = usePathname();
  const router = useRouter();

  React.useEffect(() => {
    if (loading) return;
    if (!session) router.replace('/login');
    else if (!isClient) router.replace('/overview');
  }, [loading, session, isClient, router]);

  if (loading || !session || !isClient) {
    return (
      <div className="min-h-dvh bg-background p-6">
        <Skeleton className="h-8 w-40" />
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  const brandName = workspace?.brandName || workspace?.name || 'Portal';

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-4xl items-center gap-3 px-4 sm:px-6">
          {workspace?.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={workspace.logoUrl}
              alt={brandName}
              className="size-7 rounded-[7px] border border-border object-cover"
            />
          ) : (
            <Brand withWordmark={false} />
          )}
          <div className="min-w-0">
            <p className="truncate text-[13.5px] font-semibold leading-4">{brandName}</p>
            <p className="truncate text-[11px] leading-4 text-muted-foreground">Client portal</p>
          </div>

          <div className="ml-auto flex items-center gap-1">
            <LiveStatus />
            <JoinRequestsButton />
            <ThemeToggle />
            <div className="ml-1 flex items-center gap-2">
              <Avatar name={session.user.name} src={session.user.avatarUrl} size="sm" />
              <button
                type="button"
                onClick={() => void signOut()}
                className="rounded-[6px] p-1.5 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="size-3.5" />
              </button>
            </div>
          </div>
        </div>

        <nav className="mx-auto flex w-full max-w-4xl gap-1 px-4 pb-2 sm:px-6" aria-label="Portal">
          {nav.map((item) => {
            const active = item.href === '/portal' ? pathname === '/portal' : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-1.5 rounded-[7px] px-2.5 py-1.5 text-[12.5px] transition-colors',
                  active
                    ? 'bg-accent-soft font-medium text-accent'
                    : 'text-muted-foreground hover:bg-surface-muted hover:text-foreground',
                )}
              >
                <Icon className="size-3.5" aria-hidden />
                {item.label}
              </Link>
            );
          })}
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto h-7"
            onClick={() => router.push('/portal/requests?new=1')}
          >
            <Plus className="size-3.5" aria-hidden />
            New request
          </Button>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>

      <footer className="mx-auto w-full max-w-4xl px-4 pb-8 text-[11.5px] text-muted-foreground sm:px-6">
        {brandName} · {session.user.name}
      </footer>

      <AssistantPanel />
    </div>
  );
}
