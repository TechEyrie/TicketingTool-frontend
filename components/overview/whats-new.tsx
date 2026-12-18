'use client';

import { Sparkles } from 'lucide-react';
import * as React from 'react';

import { Button } from '@/components/ui/button';

const STORAGE_KEY = 'saqrih-whats-new-2026-12';

const ITEMS: Array<{ title: string; text: string }> = [
  {
    title: 'Quick add',
    text: 'Type one line on Tasks or Tickets: “Fix footer for Northwind, high, due Friday”. The form opens filled in for a check.',
  },
  {
    title: 'My day',
    text: 'The strip on Overview shows your overdue and due-today work, with Done and Start timer on each row.',
  },
  {
    title: 'Timer',
    text: 'The clock button in the top bar starts a timer on a task. Stop it there to log the time. Undo is one click.',
  },
  {
    title: 'Undo',
    text: 'Bulk changes, row edits and assistant updates show an Undo button for a few seconds.',
  },
  {
    title: '@mentions',
    text: 'Type @ in a comment to tell a teammate. They get a notification in the app.',
  },
  {
    title: 'Edit rows in place',
    text: 'On large screens, change status, priority or assignee straight in a list row.',
  },
  {
    title: 'Ctrl + K actions',
    text: 'The search palette also creates tasks, asks the assistant and switches workspace.',
  },
  {
    title: 'Ask the assistant',
    text: 'The yellow Ask button works on every screen. Try “What changed since yesterday?” on Overview.',
  },
];

/** A one-time card that tells people what is new. "Got it" keeps it away. */
export function WhatsNew() {
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    try {
      setVisible(localStorage.getItem(STORAGE_KEY) !== '1');
    } catch {
      setVisible(true);
    }
  }, []);

  function dismiss() {
    try {
      localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // Private mode can block storage. It just shows again next time.
    }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <section className="rounded-[var(--radius)] border border-accent/30 bg-accent-soft/30 p-4 shadow-soft">
      <div className="flex items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-[8px] bg-accent-soft text-accent">
          <Sparkles className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[13.5px] font-semibold">Small things that save time</h2>
          <p className="mt-0.5 text-[12px] leading-5 text-muted-foreground">
            New tools to help you get more done with fewer clicks.
          </p>
          <ul className="mt-3 grid gap-x-5 gap-y-2 sm:grid-cols-2">
            {ITEMS.map((item) => (
              <li key={item.title} className="text-[12px] leading-5 text-muted-foreground">
                <span className="font-medium text-foreground">{item.title}.</span> {item.text}
              </li>
            ))}
          </ul>
          <Button size="sm" className="mt-3" onClick={dismiss}>
            Got it
          </Button>
        </div>
      </div>
    </section>
  );
}
