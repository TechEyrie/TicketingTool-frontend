'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  ListFilter,
  Building2,
  CalendarDays,
  Clock,
  Command,
  FolderKanban,
  LayoutDashboard,
  ListChecks,
  Menu,
  Plus,
  Settings,
  Sparkles,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import * as React from 'react';

import { AssistantPanel } from '@/components/assistant/assistant-panel';
import { Brand } from '@/components/brand';
import { SetupNotice } from '@/components/health-panel';
import { JoinRequestsButton } from '@/components/join-requests';
import { LiveStatus } from '@/components/live-status';
import { NotificationsMenu } from '@/components/notifications-menu';
import { SearchPalette } from '@/components/search-palette';
import { useSession } from '@/components/session-provider';
import { useWorkspaceInfo } from '@/lib/queries';
import { ThemeToggle } from '@/components/theme-toggle';
import { TimerButton } from '@/components/timer-button';
import { UserMenu } from '@/components/user-menu';
import { WorkspaceDialog } from '@/components/workspace-dialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip } from '@/components/ui/tooltip';
import { NEW_WORKSPACE_EVENT } from '@/lib/assistant-events';
import { cn } from '@/lib/utils';

type NavItem = { label: string; href: string; icon: typeof LayoutDashboard };

const staffGroups: Array<{ label: string; items: NavItem[] }> = [
  {
    label: 'Work',
    items: [
      { label: 'Overview', href: '/overview', icon: LayoutDashboard },
      { label: 'Clients', href: '/clients', icon: Building2 },
      { label: 'Projects', href: '/projects', icon: FolderKanban },
      { label: 'Tasks', href: '/tasks', icon: ListChecks },
      { label: 'Tickets', href: '/tickets', icon: Ticket },
      { label: 'Triage', href: '/triage', icon: ListFilter },
      { label: 'Calendar', href: '/calendar', icon: CalendarDays },
      { label: 'Timesheets', href: '/timesheets', icon: Clock },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { label: 'People', href: '/people', icon: Users },
      { label: 'Reports', href: '/reports', icon: BarChart3 },
      { label: 'Settings', href: '/settings', icon: Settings },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [workspaceOpen, setWorkspaceOpen] = React.useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { session, workspace, loading, error, isClient, canManage } = useSession();
  const { data: workspaceData } = useWorkspaceInfo();
  const pendingApprovals = (workspaceData?.workspace.settings.agentProposals ?? []).filter(
    (proposal) => proposal.status === 'pending',
  ).length;

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!loading && !session) router.replace('/login');
  }, [loading, session, router]);

  // A client account belongs in the portal, not in the team workspace.
  React.useEffect(() => {
    if (isClient && !pathname.startsWith('/portal')) router.replace('/portal');
  }, [isClient, pathname, router]);

  // The command palette asks the shell to open the "New workspace" dialog.
  React.useEffect(() => {
    function onNewWorkspace() {
      setMobileOpen(false);
      setWorkspaceOpen(true);
    }
    window.addEventListener(NEW_WORKSPACE_EVENT, onNewWorkspace);
    return () => window.removeEventListener(NEW_WORKSPACE_EVENT, onNewWorkspace);
  }, []);

  React.useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  React.useEffect(() => {
    if (!mobileOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setMobileOpen(false);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  if (loading) {
    return (
      <div className="flex min-h-dvh bg-background">
        <div className="hidden w-56 shrink-0 border-r border-border bg-surface p-4 lg:block">
          <Skeleton className="mb-6 h-7 w-28" />
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-7 w-full" />
            ))}
          </div>
        </div>
        <div className="flex-1 p-6">
          <Skeleton className="h-8 w-40" />
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-36 w-full" />
            <Skeleton className="h-36 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-6">
        <div className="max-w-sm rounded-[var(--radius)] border border-border bg-surface p-6 text-center shadow-soft">
          <p className="text-[15px] font-semibold">We could not open your workspace</p>
          <p className="mt-1.5 text-[13px] leading-5 text-muted-foreground">{error}</p>
          <Button className="mt-4" size="sm" onClick={() => window.location.reload()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  if (!session) return null;

  return (
    <div className="min-h-dvh bg-background">
      <div className="flex">
        <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-border bg-surface lg:flex">
          <SidebarContent pathname={pathname} onNewWorkspace={() => setWorkspaceOpen(true)} />
        </aside>

        <AnimatePresence>
          {mobileOpen ? (
            <>
              <motion.div
                className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px] lg:hidden"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                onClick={() => setMobileOpen(false)}
                aria-hidden
              />
              <motion.aside
                className="fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-surface lg:hidden"
                initial={{ x: -16, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -16, opacity: 0 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                role="dialog"
                aria-modal="true"
                aria-label="Main menu"
              >
                <div className="flex items-center justify-between px-4 py-3.5">
                  <Brand />
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-[6px] p-1.5 text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                    aria-label="Close menu"
                  >
                    <X className="size-4" />
                  </button>
                </div>
                <SidebarContent
                  pathname={pathname}
                  onNewWorkspace={() => {
                    setMobileOpen(false);
                    setWorkspaceOpen(true);
                  }}
                />
              </motion.aside>
            </>
          ) : null}
        </AnimatePresence>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-background/85 px-3 backdrop-blur-md sm:px-5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="-ml-1 rounded-[8px] p-2 text-muted-foreground hover:bg-surface-muted hover:text-foreground lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="size-4" />
            </button>

            <div className="flex items-center gap-2 lg:hidden">
              <Brand withWordmark={false} />
            </div>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="ml-1 hidden h-8 w-56 items-center gap-2 rounded-[8px] border border-border bg-surface px-2.5 text-left text-[12.5px] text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground-soft sm:flex md:w-64"
            >
              <Command className="size-3.5" aria-hidden />
              <span className="flex-1">Search work…</span>
              <kbd className="rounded border border-border bg-surface-muted px-1.5 py-0.5 font-sans text-[10px] tracking-wide">
                Ctrl K
              </kbd>
            </button>

            <div className="ml-auto flex items-center gap-1">
              <Button
                size="sm"
                className="mr-1 hidden sm:inline-flex"
                onClick={() => router.push(pathname.startsWith('/tickets') ? '/tickets?new=1' : '/tasks?new=1')}
              >
                <Plus className="size-3.5" aria-hidden />
                New
              </Button>
              <LiveStatus />
              {canManage && pendingApprovals > 0 ? (
                <Link
                  href="/overview#approvals"
                  className="relative flex size-8 items-center justify-center rounded-[8px] text-accent transition-colors hover:bg-accent-soft"
                  title={`${pendingApprovals} agent proposal${pendingApprovals === 1 ? '' : 's'} need approval`}
                  aria-label={`${pendingApprovals} agent proposals need approval`}
                >
                  <Sparkles className="size-4" aria-hidden />
                  <span className="tabular absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9.5px] font-semibold text-accent-foreground">
                    {pendingApprovals}
                  </span>
                </Link>
              ) : null}
              <TimerButton />
              <JoinRequestsButton />
              <NotificationsMenu />
              <ThemeToggle />
              <UserMenu />
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
            <SetupNotice />
            {children}
          </main>
        </div>
      </div>

      <SearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
      <WorkspaceDialog open={workspaceOpen} onClose={() => setWorkspaceOpen(false)} />
      <AssistantPanel />
    </div>
  );
}

function SidebarContent({ pathname, onNewWorkspace }: { pathname: string; onNewWorkspace: () => void }) {
  const { workspace, workspaces, switchWorkspace, canManage } = useSession();
  const router = useRouter();

  return (
    <>
      <div className="hidden items-center px-4 py-3.5 lg:flex">
        <Brand />
      </div>

      <div className="px-3 pb-1">
        {workspaces.length > 1 ? (
          <label className="block">
            <span className="sr-only">Workspace</span>
            <select
              value={workspace?.id ?? ''}
              onChange={(event) => {
                switchWorkspace(event.target.value);
                router.refresh();
              }}
              className="h-8 w-full rounded-[7px] border border-border bg-surface-muted px-2 text-[12.5px] font-medium text-foreground"
            >
              {workspaces.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="truncate px-1 py-1 text-[12.5px] font-medium text-foreground" title={workspace?.name}>
            {workspace?.name ?? 'Workspace'}
          </p>
        )}
        <Tooltip label="Create another workspace. You can own up to 5." className="mt-1 w-full">
          <button
            type="button"
            onClick={onNewWorkspace}
            className="flex w-full items-center gap-1.5 rounded-[7px] px-1 py-1 text-[12px] text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
          >
            <Plus className="size-3.5" aria-hidden />
            New workspace
          </button>
        </Tooltip>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-2 pb-4 pt-2" aria-label="Main">
        {staffGroups.map((group) => (
          <div key={group.label}>
            <p className="px-2 pb-1.5 text-[10.5px] font-medium uppercase tracking-[0.08em] text-muted-foreground/80">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-2.5 rounded-[7px] px-2 py-1.5 text-[13px] transition-colors',
                        active
                          ? 'bg-accent-soft font-medium text-accent'
                          : 'text-foreground-soft hover:bg-surface-muted hover:text-foreground',
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-border p-3">
        <div className="rounded-[8px] border border-border bg-surface-muted/60 p-2.5">
          <p className="text-[12px] font-medium">
            {workspace?.role ? roleLabel(workspace.role) : 'Team'} account
          </p>
          <p className="mt-0.5 text-[11.5px] leading-4 text-muted-foreground">
            {canManage ? 'You can invite people and change settings.' : 'Ask an admin for access changes.'}
          </p>
        </div>
      </div>
    </>
  );
}

function roleLabel(role: string): string {
  return role.charAt(0).toUpperCase() + role.slice(1);
}
