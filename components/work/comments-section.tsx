'use client';

import { Send, Trash2 } from 'lucide-react';
import * as React from 'react';

import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { useAddComment, useDeleteComment, usePeople } from '@/lib/queries';
import { ApiError } from '@/lib/api';
import { useSession } from '@/components/session-provider';
import type { Comment, Person } from '@/lib/types';
import { cn, timeAgo } from '@/lib/utils';

type Mention = { query: string; start: number };

/** "@Name" of a team member in a comment body gets the accent colour. */
function CommentBody({ body, people }: { body: string; people: Person[] }) {
  if (people.length === 0) return <>{body}</>;
  const names = new Set<string>();
  for (const person of people) {
    names.add(person.name.toLowerCase());
    names.add((person.name.toLowerCase().split(/\s+/)[0] ?? '').trim());
  }
  const parts = body.split(/(@[\p{L}][\p{L}\p{N}._-]*(?:\s+[\p{L}][\p{L}\p{N}._-]*)?)/gu);
  return (
    <>
      {parts.map((part, index) =>
        part.startsWith('@') && names.has(part.slice(1).toLowerCase()) ? (
          <span key={index} className="rounded-[4px] bg-accent-soft px-0.5 font-medium text-accent">
            {part}
          </span>
        ) : (
          <React.Fragment key={index}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}

export function CommentsSection({
  itemId,
  comments,
  allowInternal = true,
}: {
  itemId: string;
  comments: Comment[];
  allowInternal?: boolean;
}) {
  const [body, setBody] = React.useState('');
  const [internal, setInternal] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [mention, setMention] = React.useState<Mention | null>(null);
  const [active, setActive] = React.useState(0);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const toast = useToast();
  const add = useAddComment(itemId);
  const remove = useDeleteComment(itemId);
  const { session } = useSession();
  // Staff only: the client portal never loads the team list.
  const { data: peopleData } = usePeople({ enabled: allowInternal });
  const team = (peopleData?.people ?? []).filter(
    (person) => person.id !== session?.user.id && person.role !== 'client',
  );
  const query = mention?.query.toLowerCase() ?? '';
  const suggestions = mention
    ? team.filter((person) => person.name.toLowerCase().includes(query)).slice(0, 6)
    : [];

  function onChange(event: React.ChangeEvent<HTMLTextAreaElement>) {
    const value = event.target.value;
    setBody(value);
    if (!allowInternal) return;
    const caret = event.target.selectionStart ?? value.length;
    const match = /(?:^|\s)@([\p{L}\p{N}_.-]*)$/u.exec(value.slice(0, caret));
    if (match) {
      setMention({ query: match[1] ?? '', start: caret - (match[1]?.length ?? 0) - 1 });
      setActive(0);
    } else {
      setMention(null);
    }
  }

  function insertMention(person: Person) {
    if (!mention) return;
    const caret = textareaRef.current?.selectionStart ?? body.length;
    const before = body.slice(0, mention.start);
    const after = body.slice(caret);
    const inserted = `@${person.name} `;
    setBody(`${before}${inserted}${after}`);
    setMention(null);
    requestAnimationFrame(() => {
      const element = textareaRef.current;
      if (!element) return;
      const position = before.length + inserted.length;
      element.focus();
      element.setSelectionRange(position, position);
    });
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (suggestions.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => (index + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => (index - 1 + suggestions.length) % suggestions.length);
    } else if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault();
      const person = suggestions[Math.min(active, suggestions.length - 1)];
      if (person) insertMention(person);
    } else if (event.key === 'Escape') {
      setMention(null);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!body.trim()) {
      setError('Write something first.');
      return;
    }
    setError(null);
    try {
      await add.mutateAsync({ body: body.trim(), internal });
      setBody('');
      setInternal(false);
      setMention(null);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'We could not post it. Try again.');
    }
  }

  async function deleteComment(comment: Comment) {
    try {
      await remove.mutateAsync(comment.id);
      toast.success('Comment removed.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not remove it.');
    }
  }

  return (
    <section className="rounded-[var(--radius)] border border-border bg-surface shadow-soft">
      <header className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <h2 className="text-[13px] font-semibold">Conversation</h2>
        <span className="text-[11.5px] text-muted-foreground">
          {comments.length === 0 ? 'No messages yet' : `${comments.length} message${comments.length === 1 ? '' : 's'}`}
        </span>
      </header>

      <div className="divide-y divide-border/70">
        {comments.length === 0 ? (
          <p className="px-4 py-6 text-center text-[12.5px] leading-5 text-muted-foreground">
            Nothing here yet. A comment keeps the whole story with the work.
          </p>
        ) : (
          comments.map((comment) => (
            <article key={comment.id} className="group flex gap-3 px-4 py-3">
              <Avatar name={comment.authorName} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <p className="text-[12.5px] font-medium">{comment.authorName}</p>
                  {comment.authorRole === 'client' ? (
                    <span className="rounded-full bg-info-soft px-1.5 py-0.5 text-[10px] font-medium text-info">
                      Client
                    </span>
                  ) : null}
                  {comment.internal ? (
                    <span className="rounded-full bg-warning-soft px-1.5 py-0.5 text-[10px] font-medium text-warning">
                      Team only
                    </span>
                  ) : null}
                  <span className="text-[11px] text-muted-foreground">{timeAgo(comment.createdAt)}</span>
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words text-[13px] leading-6 text-foreground-soft">
                  <CommentBody body={comment.body} people={allowInternal ? team : []} />
                </p>
              </div>
              {comment.authorId && comment.authorId === session?.user.id ? (
                <button
                  type="button"
                  onClick={() => void deleteComment(comment)}
                  className="self-start rounded-[6px] p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-surface-muted hover:text-danger focus-visible:opacity-100 group-hover:opacity-100"
                  aria-label="Delete your comment"
                >
                  <Trash2 className="size-3.5" />
                </button>
              ) : null}
            </article>
          ))
        )}
      </div>

      <form onSubmit={submit} className="border-t border-border bg-surface-muted/30 p-3">
        <div className="relative">
          {suggestions.length > 0 ? (
            <ul
              role="listbox"
              aria-label="Team members"
              className="absolute bottom-full left-0 z-20 mb-1 w-64 overflow-hidden rounded-[10px] border border-border bg-surface py-1 shadow-pop"
            >
              {suggestions.map((person, index) => (
                <li key={person.id} role="option" aria-selected={index === active}>
                  <button
                    type="button"
                    onMouseDown={(event) => {
                      event.preventDefault();
                      insertMention(person);
                    }}
                    onMouseEnter={() => setActive(index)}
                    className={cn(
                      'flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[12.5px] transition-colors',
                      index === active ? 'bg-accent-soft text-accent' : 'text-foreground-soft hover:bg-surface-muted',
                    )}
                  >
                    <Avatar name={person.name} src={person.avatarUrl} size="sm" />
                    <span className="truncate">{person.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <Textarea
            ref={textareaRef}
            value={body}
            onChange={onChange}
            onKeyDown={onKeyDown}
            placeholder="Write an update. Everyone on the work can read it."
            className="min-h-20 bg-surface"
            invalid={Boolean(error)}
            aria-autocomplete="list"
          />
        </div>
        {error ? <p className="mt-1 text-[12px] text-danger">{error}</p> : null}
        {allowInternal ? (
          <p className="mt-1 text-[11.5px] text-muted-foreground">
            Type @ to mention a teammate. They get a notification in the app.
          </p>
        ) : null}
        <div className="mt-2 flex items-center justify-between gap-2">
          {allowInternal ? (
            <label className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
              <input
                type="checkbox"
                checked={internal}
                onChange={(event) => setInternal(event.target.checked)}
                className="size-3.5 accent-[var(--accent)]"
              />
              Team only note
            </label>
          ) : (
            <span />
          )}
          <Button type="submit" size="sm" loading={add.isPending}>
            <Send className="size-3.5" aria-hidden />
            Send
          </Button>
        </div>
      </form>
    </section>
  );
}
