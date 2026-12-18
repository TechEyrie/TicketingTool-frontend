'use client';

import * as React from 'react';

import { Avatar } from '@/components/ui/avatar';
import { useSession } from '@/components/session-provider';
import { Textarea } from '@/components/ui/field';
import { usePeople } from '@/lib/queries';
import type { Person } from '@/lib/types';
import { cn } from '@/lib/utils';

type Mention = { query: string; start: number };

/**
 * Textarea that shows a dropdown of workspace people when you type "@".
 * Pick a name with click, Enter or Tab. Arrow keys move through the list.
 * Set singleLine for one-line fields. Then Enter calls onSubmit when the list is closed.
 */
export const MentionTextarea = React.forwardRef<
  HTMLTextAreaElement,
  Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> & {
    value: string;
    onChange: (value: string) => void;
    invalid?: boolean;
    singleLine?: boolean;
    onSubmit?: () => void;
  }
>(({ value, onChange, invalid, className, onKeyDown, singleLine, onSubmit, ...props }, forwardedRef) => {
  const [mention, setMention] = React.useState<Mention | null>(null);
  const [active, setActive] = React.useState(0);
  const [dropUp, setDropUp] = React.useState(true);
  const innerRef = React.useRef<HTMLTextAreaElement | null>(null);
  const { session } = useSession();
  const { data: peopleData } = usePeople();
  const team = (peopleData?.people ?? []).filter((person) => person.id !== session?.user.id);
  const query = mention?.query.toLowerCase() ?? '';
  const suggestions = mention
    ? team.filter((person) => person.name.toLowerCase().includes(query)).slice(0, 6)
    : [];

  function setRefs(node: HTMLTextAreaElement | null) {
    innerRef.current = node;
    if (typeof forwardedRef === 'function') forwardedRef(node);
    else if (forwardedRef) forwardedRef.current = node;
  }

  function chooseSide() {
    const element = innerRef.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    setDropUp(spaceBelow < 180 && spaceBelow < spaceAbove);
  }

  function handleChange(event: React.ChangeEvent<HTMLTextAreaElement>) {
    const next = event.target.value;
    onChange(next);
    const caret = event.target.selectionStart ?? next.length;
    const match = /(?:^|\s)@([\p{L}\p{N}_.-]*)$/u.exec(next.slice(0, caret));
    if (match) {
      if (!mention) chooseSide();
      setMention({ query: match[1] ?? '', start: caret - (match[1]?.length ?? 0) - 1 });
      setActive(0);
    } else {
      setMention(null);
    }
  }

  function insertMention(person: Person) {
    if (!mention) return;
    const caret = innerRef.current?.selectionStart ?? value.length;
    const before = value.slice(0, mention.start);
    const after = value.slice(caret);
    const inserted = `@${person.name} `;
    onChange(`${before}${inserted}${after}`);
    setMention(null);
    requestAnimationFrame(() => {
      const element = innerRef.current;
      if (!element) return;
      const position = before.length + inserted.length;
      element.focus();
      element.setSelectionRange(position, position);
    });
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (suggestions.length > 0) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActive((index) => (index + 1) % suggestions.length);
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActive((index) => (index - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault();
        const person = suggestions[Math.min(active, suggestions.length - 1)];
        if (person) insertMention(person);
        return;
      }
      if (event.key === 'Escape') {
        setMention(null);
        return;
      }
    }
    if (singleLine && event.key === 'Enter') {
      event.preventDefault();
      onSubmit?.();
      return;
    }
    onKeyDown?.(event);
  }

  return (
    <div className="relative">
      {suggestions.length > 0 ? (
        <ul
          role="listbox"
          aria-label="Team members"
          className={cn(
            'absolute left-0 z-30 w-64 overflow-hidden rounded-[10px] border border-border bg-surface py-1 shadow-pop',
            dropUp ? 'bottom-full mb-1' : 'top-full mt-1',
          )}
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
        {...props}
        ref={setRefs}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        className={cn(singleLine && 'min-h-0 resize-none', className)}
        invalid={invalid}
        rows={singleLine ? 1 : undefined}
        aria-autocomplete="list"
      />
    </div>
  );
});
MentionTextarea.displayName = 'MentionTextarea';
