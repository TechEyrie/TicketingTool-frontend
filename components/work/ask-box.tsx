'use client';

import { MessageCircleQuestion, Send } from 'lucide-react';
import * as React from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/** Plain-language question box for clients. The caller supplies the ask function. */
export function AskBox({
  title,
  description,
  placeholder,
  ask,
}: {
  title: string;
  description: string;
  placeholder: string;
  ask: (question: string) => Promise<string>;
}) {
  const [question, setQuestion] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [answer, setAnswer] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const text = question.trim();
    if (text.length < 3) return;
    setBusy(true);
    setError(null);
    try {
      const reply = await ask(text);
      setAnswer(reply);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not answer right now.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-[var(--radius)] border border-border bg-surface p-3.5 shadow-soft">
      <h2 className="flex items-center gap-2 text-[13.5px] font-semibold">
        <MessageCircleQuestion className="size-3.5 text-accent" aria-hidden />
        {title}
      </h2>
      <p className="mt-0.5 text-[12px] text-muted-foreground">{description}</p>
      <form onSubmit={submit} className="mt-2.5 flex items-center gap-2">
        <Input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder={placeholder}
          className="h-8 flex-1"
          maxLength={500}
          aria-label={title}
        />
        <Button type="submit" size="sm" loading={busy} disabled={question.trim().length < 3}>
          <Send className="size-3.5" aria-hidden />
          Ask
        </Button>
      </form>
      {answer ? (
        <p className="mt-2.5 whitespace-pre-wrap rounded-[8px] border border-accent/30 bg-accent-soft/30 px-3 py-2 text-[12.5px] leading-5 text-foreground-soft">
          {answer}
        </p>
      ) : null}
      {error ? <p className="mt-2 text-[12px] text-danger">{error}</p> : null}
    </section>
  );
}
