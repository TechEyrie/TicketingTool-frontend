'use client';

import { ArrowRight, Building2, CornerDownLeft, FolderKanban, FolderPlus, ListChecks, Plus, Search, Sparkles, Ticket, Undo2, User } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import * as React from 'react';

import { useSession } from '@/components/session-provider';
import { MAX_OWNED_WORKSPACES } from '@/components/workspace-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';
import { askAssistant, openNewWorkspace, NEW_ITEM_EVENT } from '@/lib/assistant-events';
import { useQueryClient } from '@tanstack/react-query';
import { invalidateWork } from '@/lib/queries';
import type { CommandApplyResult, CommandPlan, SearchResults } from '@/lib/types';
import { statusMeta } from '@/lib/format';

const links = [
  { label: 'Overview', href: '/overview' },
  { label: 'Clients', href: '/clients' },
  { label: 'Projects', href: '/projects' },
  { label: 'Tasks', href: '/tasks' },
  { label: 'Tickets', href: '/tickets' },
  { label: 'Triage mode', href: '/triage' },
  { label: 'Calendar', href: '/calendar' },
  { label: 'Timesheets', href: '/timesheets' },
  { label: 'People', href: '/people' },
  { label: 'Reports', href: '/reports' },
  { label: 'Settings', href: '/settings' },
];

type PaletteAction = {
  key: string;
  label: string;
  hint: string;
  icon: typeof Plus;
  run: () => void;
};

const emptyResults: SearchResults = { items: [], clients: [], projects: [], people: [] };

/** Ctrl K: find work, clients, projects and people, or run an AI command. */
export function SearchPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { workspace, workspaces, switchWorkspace } = useSession();
  const [term, setTerm] = React.useState('');
  const [results, setResults] = React.useState<SearchResults>(emptyResults);
  const [searching, setSearching] = React.useState(false);
  const [planning, setPlanning] = React.useState(false);
  const [plan, setPlan] = React.useState<CommandPlan | null>(null);
  const [applying, setApplying] = React.useState(false);
  const [outcome, setOutcome] = React.useState<CommandApplyResult | null>(null);
  const [canUndo, setCanUndo] = React.useState(false);

  React.useEffect(() => {
    if (!open) {
      setTerm('');
      setResults(emptyResults);
      setPlan(null);
      setOutcome(null);
      setCanUndo(false);
    }
  }, [open]);

  React.useEffect(() => {
    if (!open || !workspace) return;
    const query = term.trim();
    if (query.length < 1) {
      setResults(emptyResults);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const data = await apiFetch<SearchResults>('/api/search', { query: { q: query } });
        if (!cancelled) setResults(data);
      } catch {
        if (!cancelled) setResults(emptyResults);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [term, open, workspace]);

  function go(href: string) {
    onClose();
    router.push(href);
  }

  function openCreate(type: 'task' | 'ticket') {
    onClose();
    const path = type === 'task' ? '/tasks' : '/tickets';
    if (pathname === path || pathname.startsWith(`${path}/`)) {
      window.dispatchEvent(new CustomEvent(NEW_ITEM_EVENT, { detail: { type } }));
    } else {
      router.push(`${path}?new=1`);
    }
  }

  async function askAi() {
    const text = term.trim();
    if (!text) return;
    setPlanning(true);
    setOutcome(null);
    setPlan(null);
    try {
      const next = await apiFetch<CommandPlan>('/api/assistant/command', {
        method: 'POST',
        body: { text },
      });
      setPlan(next);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'The assistant could not plan that command.');
    } finally {
      setPlanning(false);
    }
  }

  async function applyPlan() {
    if (!plan) return;
    setApplying(true);
    try {
      const result = await apiFetch<CommandApplyResult>('/api/assistant/command/apply', {
        method: 'POST',
        body: { planId: plan.planId },
      });
      setOutcome(result);
      setCanUndo(result.canUndo);
      await invalidateWork(queryClient);
      toast.success(`${result.applied} step${result.applied === 1 ? '' : 's'} done.`);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'The command did not run.');
    } finally {
      setApplying(false);
    }
  }

  async function undoPlan() {
    if (!plan) return;
    setApplying(true);
    try {
      const result = await apiFetch<{ restored: number }>('/api/assistant/command/undo', {
        method: 'POST',
        body: { planId: plan.planId },
      });
      setCanUndo(false);
      await invalidateWork(queryClient);
      toast.success(`${result.restored} change${result.restored === 1 ? '' : 's'} put back.`);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Nothing to undo.');
    } finally {
      setApplying(false);
    }
  }

  const actions: PaletteAction[] = [
    { key: 'new-task', label: 'Create task', hint: 'Open the new task form', icon: Plus, run: () => openCreate('task') },
    { key: 'new-ticket', label: 'Create ticket', hint: 'Open the new ticket form', icon: Ticket, run: () => openCreate('ticket') },
    { key: 'triage', label: 'Open Triage mode', hint: 'Keyboard queue for tickets', icon: ListChecks, run: () => go('/triage') },
    {
      key: 'ask',
      label: 'Ask the assistant',
      hint: 'Open the assistant panel',
      icon: Sparkles,
      run: () => {
        onClose();
        askAssistant();
      },
    },
    ...workspaces
      .filter((entry) => entry.id !== workspace?.id)
      .map<PaletteAction>((entry) => ({
        key: `switch-${entry.id}`,
        label: `Switch to ${entry.name}`,
        hint: 'Change workspace',
        icon: ArrowRight,
        run: () => {
          onClose();
          switchWorkspace(entry.id);
          router.refresh();
        },
      })),
    {
      key: 'new-workspace',
      label: 'New workspace…',
      hint: `You can own up to ${MAX_OWNED_WORKSPACES}`,
      icon: FolderPlus,
      run: () => {
        onClose();
        openNewWorkspace();
      },
    },
  ];

  const needle = term.trim().toLowerCase();
  const filteredActions = actions.filter(
    (action) => action.label.toLowerCase().includes(needle) || action.hint.toLowerCase().includes(needle),
  );
  const filteredLinks = links.filter((link) => link.label.toLowerCase().includes(needle));
  const hasResults =
    results.items.length + results.clients.length + results.projects.length + results.people.length > 0;
  const commandText = term.trim();

  return (
    <Dialog open={open} onClose={onClose} title="Command bar" description="Find work, jump to a page, or tell the assistant what to do." size="md">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          value={term}
          onChange={(event) => {
            setTerm(event.target.value);
            if (plan || outcome) {
              setPlan(null);
              setOutcome(null);
            }
          }}
          placeholder="Search, or type a command: move urgent tickets to Dev…"
          className="pl-8"
          autoComplete="off"
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              if (plan && !outcome) void applyPlan();
              else if (commandText.length >= 4) void askAi();
              else if (results.items[0]?.href) go(results.items[0].href);
              else if (filteredActions[0]) filteredActions[0].run();
              else if (filteredLinks[0]) go(filteredLinks[0].href);
            }
          }}
        />
      </div>

      {commandText.length >= 4 ? (
        <div className="mt-2 rounded-[8px] border border-accent/30 bg-accent-soft/40 p-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="size-3.5 shrink-0 text-accent" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-[12.5px] text-foreground-soft">
              {plan ? plan.summary : `Run with AI: “${commandText}”`}
            </span>
            {!plan ? (
              <button
                type="button"
                onClick={() => void askAi()}
                disabled={planning}
                className="rounded-[7px] bg-accent px-2.5 py-1 text-[11.5px] font-medium text-accent-foreground disabled:opacity-60"
              >
                {planning ? 'Thinking…' : 'Plan it'}
              </button>
            ) : !outcome ? (
              <button
                type="button"
                onClick={() => void applyPlan()}
                disabled={applying || plan.actions.length === 0}
                className="rounded-[7px] bg-accent px-2.5 py-1 text-[11.5px] font-medium text-accent-foreground disabled:opacity-60"
              >
                {applying ? 'Running…' : `Apply ${plan.actions.length || ''} step${plan.actions.length === 1 ? '' : 's'}`}
              </button>
            ) : null}
          </div>
          {plan && plan.actions.length > 0 && !outcome ? (
            <ul className="mt-2 space-y-1">
              {plan.actions.map((action, index) => (
                <li key={index} className="text-[12px] text-foreground-soft">
                  <span className="mr-1.5 font-mono text-[10.5px] uppercase text-muted-foreground">{action.tool.replace(/_/g, ' ')}</span>
                  {String(action.args.title ?? action.args.item ?? '')} {action.label}
                </li>
              ))}
            </ul>
          ) : null}
          {outcome ? (
            <div className="mt-2 space-y-1">
              {outcome.results.map((row, index) => (
                <p key={index} className={row.ok ? 'text-[12px] text-foreground-soft' : 'text-[12px] text-danger'}>
                  {row.ok ? '✓ ' : '× '}
                  {row.label}
                  {row.error ? ` — ${row.error}` : ''}
                </p>
              ))}
              {canUndo ? (
                <button
                  type="button"
                  onClick={() => void undoPlan()}
                  disabled={applying}
                  className="mt-1 flex items-center gap-1 rounded-[7px] border border-border bg-surface px-2 py-1 text-[11.5px] font-medium text-foreground-soft hover:border-border-strong"
                >
                  <Undo2 className="size-3" aria-hidden />
                  Undo these changes
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="mt-3 max-h-[58vh] space-y-4 overflow-y-auto pr-0.5">
        {results.items.length > 0 ? (
          <Section title="Work">
            {results.items.map((item) => (
              <Row key={item.id} onClick={() => go(item.href)} icon={item.type === 'ticket' ? Ticket : ListChecks}>
                <span className="block truncate text-[13px]">{item.title}</span>
                <span className="block text-[11.5px] text-muted-foreground">
                  {item.reference} · {statusMeta(item.status).label}
                </span>
              </Row>
            ))}
          </Section>
        ) : null}

        {results.clients.length > 0 ? (
          <Section title="Clients">
            {results.clients.map((client) => (
              <Row key={client.id} onClick={() => go(client.href)} icon={Building2}>
                <span className="block truncate text-[13px]">{client.name}</span>
              </Row>
            ))}
          </Section>
        ) : null}

        {results.projects.length > 0 ? (
          <Section title="Projects">
            {results.projects.map((project) => (
              <Row key={project.id} onClick={() => go(project.href)} icon={FolderKanban}>
                <span className="block truncate text-[13px]">{project.name}</span>
                <span className="block text-[11.5px] text-muted-foreground">{statusMeta(project.status).label}</span>
              </Row>
            ))}
          </Section>
        ) : null}

        {results.people.length > 0 ? (
          <Section title="People">
            {results.people.map((person) => (
              <Row key={person.id} onClick={() => go(person.href)} icon={User}>
                <span className="block truncate text-[13px]">{person.name}</span>
                <span className="block truncate text-[11.5px] text-muted-foreground">{person.email}</span>
              </Row>
            ))}
          </Section>
        ) : null}

        {filteredActions.length > 0 ? (
          <Section title="Actions">
            {filteredActions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.key}
                  type="button"
                  onClick={action.run}
                  className="flex w-full items-center gap-2.5 rounded-[7px] px-2 py-1.5 text-left transition-colors hover:bg-surface-muted"
                >
                  <Icon className="size-3.5 shrink-0 text-accent" aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-[13px]">{action.label}</span>
                  <span className="shrink-0 text-[11.5px] text-muted-foreground">{action.hint}</span>
                  <CornerDownLeft className="size-3 shrink-0 text-muted-foreground" aria-hidden />
                </button>
              );
            })}
          </Section>
        ) : null}

        {filteredLinks.length > 0 ? (
          <Section title="Pages">
            {filteredLinks.map((link) => (
              <button
                key={link.href}
                type="button"
                onClick={() => go(link.href)}
                className="flex w-full items-center gap-2 rounded-[7px] px-2 py-1.5 text-left text-[13px] transition-colors hover:bg-surface-muted"
              >
                <span className="flex-1">{link.label}</span>
                <CornerDownLeft className="size-3 text-muted-foreground" aria-hidden />
              </button>
            ))}
          </Section>
        ) : null}

        {searching && !hasResults ? <p className="text-[12px] text-muted-foreground">Searching…</p> : null}

        {!searching && term.trim().length >= 2 && !hasResults && filteredLinks.length === 0 && filteredActions.length === 0 ? (
          <p className="py-4 text-center text-[12.5px] text-muted-foreground">
            Nothing matches “{term.trim()}”. Press Enter to ask the assistant.
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="pb-1 text-[10.5px] font-medium uppercase tracking-[0.08em] text-muted-foreground/80">{title}</p>
      <ul className="space-y-0.5">{children}</ul>
    </div>
  );
}

function Row({
  onClick,
  icon: Icon,
  children,
}: {
  onClick: () => void;
  icon: typeof Plus;
  children: React.ReactNode;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="flex w-full items-center gap-2.5 rounded-[7px] px-2 py-1.5 text-left transition-colors hover:bg-surface-muted"
      >
        <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 flex-1">{children}</span>
        <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden />
      </button>
    </li>
  );
}
