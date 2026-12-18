'use client';

import { useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUp, Loader2, RotateCcw, Sparkles, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import * as React from 'react';

import { AssistantMarkdown } from '@/components/assistant/assistant-markdown';
import { useSession } from '@/components/session-provider';
import { apiFetch, ApiError } from '@/lib/api';
import { ASSISTANT_EVENT } from '@/lib/assistant-events';
import { useWorkspaceInfo } from '@/lib/queries';
import type { AssistantChange } from '@/lib/types';
import { useHealth } from '@/lib/use-health';
import { cn } from '@/lib/utils';

type ChatEntry = {
  role: 'user' | 'assistant';
  content: string;
  changes?: AssistantChange[];
  /** True after the person used Undo on this reply. */
  undone?: boolean;
};

/** The chat lives in memory for this visit, per workspace. A reload starts fresh. */
const threads = new Map<string, ChatEntry[]>();

/** The item, project or client on the current screen. "this task" then means the open one. */
function pageContext(pathname: string): {
  path: string;
  itemId?: string;
  projectId?: string;
  clientId?: string;
} {
  const item = /^\/(?:tasks|tickets)\/([a-f0-9]{24})/i.exec(pathname);
  if (item?.[1]) return { path: pathname, itemId: item[1] };
  const request = /^\/portal\/requests\/([a-f0-9]{24})/i.exec(pathname);
  if (request?.[1]) return { path: pathname, itemId: request[1] };
  const project = /^\/projects\/([a-f0-9]{24})/i.exec(pathname);
  if (project?.[1]) return { path: pathname, projectId: project[1] };
  const client = /^\/clients\/([a-f0-9]{24})/i.exec(pathname);
  if (client?.[1]) return { path: pathname, clientId: client[1] };
  return { path: pathname };
}

function suggestionsFor(pathname: string, isClient: boolean): string[] {
  if (isClient) {
    if (/^\/portal\/requests\/[a-f0-9]{24}/i.test(pathname)) {
      return ['Add a comment: any update on this?', 'Ask for an update on this request'];
    }
    return /^\/portal\/projects/i.test(pathname)
      ? ['Where are my projects?', 'Ask for a small change to my project']
      : ['Where are my requests?', 'Ask for a change to my website'];
  }
  if (/^\/(tasks|tickets)\/[a-f0-9]{24}/i.test(pathname)) {
    return [
      'Move this to in review',
      'Assign this to me',
      'Log 30 minutes on this',
      'Add a comment: waiting for the client',
    ];
  }
  if (/^\/projects/i.test(pathname)) return ['Which projects are active?', 'Create a project for a new client'];
  if (/^\/people/i.test(pathname)) return ['Who is on the team?', 'Who has the most open work?'];
  if (/^\/reports/i.test(pathname)) return ['Summarise the overdue work', 'What is due in the next 7 days?'];
  if (/^\/clients/i.test(pathname)) return ['List the clients', 'Add a client called Northwind Coffee'];
  if (/^\/tasks/i.test(pathname)) return ['What is overdue?', 'Create a task for …', 'What is in review?'];
  if (/^\/tickets/i.test(pathname)) return ['Which tickets are open?', 'Create a ticket for …'];
  return ['What is overdue?', 'What is due this week?', 'Create a task for …'];
}

export function AssistantPanel() {
  const pathname = usePathname() ?? '';
  const reduced = useReducedMotion();
  const queryClient = useQueryClient();
  const { workspace, session, isClient } = useSession();
  const { data: health } = useHealth();
  const { data: info } = useWorkspaceInfo();

  const workspaceId = workspace?.id ?? 'none';
  const [open, setOpen] = React.useState(false);
  const [entries, setEntries] = React.useState<ChatEntry[]>([]);
  const [input, setInput] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [undoing, setUndoing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const listRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const sendRef = React.useRef<(text: string) => void>(() => {});

  // Off when the server has no key, or an admin turned it off in Settings.
  const enabled =
    Boolean(session) &&
    health?.ready?.assistant !== false &&
    info?.workspace.settings.assistant?.enabled !== false;

  React.useEffect(() => {
    setEntries(threads.get(workspaceId) ?? []);
    setError(null);
  }, [workspaceId]);

  React.useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 90);
    return () => clearTimeout(timer);
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [entries, busy, open]);

  React.useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // "Daily brief" and the command palette open the panel, sometimes with a ready message.
  React.useEffect(() => {
    function onAsk(event: Event) {
      const detail = (event as CustomEvent<{ prompt?: string }>).detail ?? {};
      setOpen(true);
      if (detail.prompt) setTimeout(() => sendRef.current(detail.prompt ?? ''), 60);
    }
    window.addEventListener(ASSISTANT_EVENT, onAsk);
    return () => window.removeEventListener(ASSISTANT_EVENT, onAsk);
  }, []);

  if (!enabled) return null;

  async function send(raw: string) {
    const content = raw.trim();
    if (!content || busy) return;
    const before = entries;
    const next: ChatEntry[] = [...before, { role: 'user', content }];
    setEntries(next);
    threads.set(workspaceId, next);
    setInput('');
    setError(null);
    setBusy(true);
    try {
      const result = await apiFetch<{ reply: string; changes: AssistantChange[] }>('/api/assistant/chat', {
        method: 'POST',
        body: {
          messages: next.slice(-12).map((entry) => ({ role: entry.role, content: entry.content })),
          context: pageContext(pathname),
        },
      });
      const changes = Array.isArray(result.changes) ? result.changes : [];
      const done: ChatEntry[] = [...next, { role: 'assistant', content: result.reply, changes }];
      setEntries(done);
      threads.set(workspaceId, done);
      if (changes.length > 0) {
        // The page refreshes at once, so the change is visible behind the panel.
        await queryClient.invalidateQueries();
      }
    } catch (caught) {
      const message =
        caught instanceof ApiError ? caught.message : 'The assistant did not answer. Try again in a moment.';
      setError(message);
      // Give the words back, so a retry is one click.
      setEntries(before);
      threads.set(workspaceId, before);
      setInput(content);
    } finally {
      setBusy(false);
    }
  }

  sendRef.current = (text: string) => void send(text);

  /** Puts back the old values of an item update. Uses the normal PATCH route. */
  async function undoEntry(index: number) {
    const entry = entries[index];
    const revert = (entry?.changes ?? []).filter((change) => change.undo?.id);
    if (revert.length === 0 || undoing) return;
    setUndoing(true);
    setError(null);
    try {
      for (const change of revert) {
        const { id, ...values } = change.undo as { id: string } & Record<string, unknown>;
        await apiFetch(`/api/items/${id}`, { method: 'PATCH', body: values });
      }
      await queryClient.invalidateQueries();
      const next = entries.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, undone: true, changes: (item.changes ?? []).map((change) => ({ ...change, undo: null })) }
          : item,
      );
      setEntries(next);
      threads.set(workspaceId, next);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'We could not undo that. Try again.');
    } finally {
      setUndoing(false);
    }
  }

  function startFresh() {
    setEntries([]);
    threads.set(workspaceId, []);
    setError(null);
  }

  const suggestions = suggestionsFor(pathname, isClient);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          'fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-accent px-3.5 py-2.5 text-[12.5px] font-medium text-accent-foreground shadow-pop transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
          open && 'invisible',
        )}
        aria-label="Open the assistant"
        title="Ask the assistant: find work or change it in plain words"
      >
        <Sparkles className="size-4" aria-hidden />
        Ask
      </button>

      <AnimatePresence>
        {open ? (
          <div className="fixed inset-0 z-[85] flex justify-end">
            <motion.div
              className="absolute inset-0 bg-black/30 backdrop-blur-[1px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => setOpen(false)}
              aria-hidden
            />
            <motion.section
              role="dialog"
              aria-modal="true"
              aria-label="Assistant"
              className="relative flex h-full w-full flex-col border-l border-border bg-surface shadow-pop sm:w-[400px]"
              initial={reduced ? { opacity: 0 } : { x: 24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { x: 24, opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              <header className="flex items-start gap-3 border-b border-border px-4 py-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-[8px] bg-accent-soft text-accent">
                  <Sparkles className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[14px] font-semibold leading-5">Assistant</h2>
                  <p className="truncate text-[11.5px] text-muted-foreground">
                    {workspace?.name ?? 'Your workspace'} · you can ask for changes in plain words
                  </p>
                </div>
                {entries.length > 0 ? (
                  <button
                    type="button"
                    onClick={startFresh}
                    className="rounded-[6px] px-2 py-1 text-[11.5px] text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
                  >
                    New chat
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="-mr-1 rounded-[6px] p-1.5 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
                  aria-label="Close the assistant"
                >
                  <X className="size-4" />
                </button>
              </header>

              <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
                {entries.length === 0 ? (
                  <div className="space-y-3">
                    <p className="text-[13px] leading-6 text-muted-foreground">
                      {isClient
                        ? 'Ask about your projects and requests, or tell me what you need. I can send a request or add a message for you.'
                        : 'Ask about the work, or say what to change. For example: "Create a high priority task for Sara to fix the footer, due Friday" or "Move this to in review".'}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {suggestions.map((line) => (
                        <button
                          key={line}
                          type="button"
                          onClick={() => {
                            if (line.endsWith('…')) {
                              setInput(line.replace(/\s*…$/, ' '));
                              inputRef.current?.focus();
                            } else {
                              void send(line);
                            }
                          }}
                          className="rounded-full border border-border bg-surface px-2.5 py-1 text-left text-[12px] text-foreground-soft transition-colors hover:border-accent/40 hover:bg-accent-soft/50 hover:text-foreground"
                        >
                          {line}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  entries.map((entry, index) =>
                    entry.role === 'user' ? (
                      <div
                        key={index}
                        className="ml-auto max-w-[88%] rounded-[12px] bg-accent-soft px-3 py-2 text-[13px] leading-5 text-foreground"
                      >
                        <p className="whitespace-pre-wrap break-words">{entry.content}</p>
                      </div>
                    ) : (
                      <div key={index} className="max-w-[94%] space-y-2">
                        <div className="rounded-[12px] border border-border bg-surface-muted/50 px-3 py-2">
                          <AssistantMarkdown text={entry.content} />
                        </div>
                        {entry.changes && entry.changes.length > 0 ? (
                          <div className="space-y-1">
                            <ul className="space-y-1">
                              {entry.changes.map((change, changeIndex) =>
                                change.href ? (
                                  <li key={changeIndex}>
                                    <Link
                                      href={change.href}
                                      onClick={() => setOpen(false)}
                                      title="Open this item"
                                      className="inline-flex items-center gap-1.5 rounded-[7px] border border-accent/30 bg-accent-soft/60 px-2 py-1 text-[11.5px] font-medium text-foreground transition-colors hover:border-accent/60"
                                    >
                                      <span className="size-1.5 rounded-full bg-accent" aria-hidden />
                                      {change.label}
                                    </Link>
                                  </li>
                                ) : (
                                  <li
                                    key={changeIndex}
                                    className="inline-flex items-center gap-1.5 rounded-[7px] border border-border bg-surface px-2 py-1 text-[11.5px] text-foreground-soft"
                                  >
                                    <span className="size-1.5 rounded-full bg-success" aria-hidden />
                                    {change.label}
                                  </li>
                                ),
                              )}
                            </ul>
                            {entry.undone ? (
                              <p className="text-[11px] text-muted-foreground">Change undone.</p>
                            ) : entry.changes.some((change) => change.undo?.id) ? (
                              <button
                                type="button"
                                onClick={() => void undoEntry(index)}
                                disabled={undoing}
                                title="Put the old values back"
                                className="inline-flex items-center gap-1 rounded-[7px] px-1.5 py-0.5 text-[11.5px] font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground disabled:opacity-50"
                              >
                                <RotateCcw className="size-3" aria-hidden />
                                {undoing ? 'Undoing…' : 'Undo changes'}
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    ),
                  )
                )}

                {busy ? (
                  <div className="flex max-w-[70%] items-center gap-2 rounded-[12px] border border-border bg-surface-muted/50 px-3 py-2 text-[12.5px] text-muted-foreground">
                    <Loader2 className="size-3.5 animate-spin" aria-hidden />
                    Thinking…
                  </div>
                ) : null}

                {error ? (
                  <p
                    className="rounded-[8px] border border-danger/25 bg-danger-soft px-3 py-2 text-[12.5px] leading-5 text-danger"
                    role="alert"
                  >
                    {error}
                  </p>
                ) : null}
              </div>

              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void send(input);
                }}
                className="border-t border-border bg-surface-muted/30 px-3 py-3"
              >
                <div className="flex items-end gap-2 rounded-[10px] border border-border bg-surface px-2.5 py-2 focus-within:border-accent/50">
                  <textarea
                    ref={inputRef}
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault();
                        void send(input);
                      }
                    }}
                    rows={1}
                    placeholder="Ask, or say what to change…"
                    className="max-h-28 min-h-6 flex-1 resize-none bg-transparent text-[13px] leading-5 text-foreground placeholder:text-muted-foreground focus:outline-none"
                    aria-label="Message the assistant"
                  />
                  <button
                    type="submit"
                    disabled={busy || !input.trim()}
                    className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
                    aria-label="Send message"
                  >
                    {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <ArrowUp className="size-3.5" aria-hidden />}
                  </button>
                </div>
                <p className="mt-1.5 text-[10.5px] leading-4 text-muted-foreground">
                  Enter sends. Shift+Enter adds a line. Check what the assistant changes.
                </p>
              </form>
            </motion.section>
          </div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
