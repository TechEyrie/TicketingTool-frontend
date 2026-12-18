'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Check, Copy, ListPlus, MessageSquarePlus, Sparkles } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';
import { invalidateWork } from '@/lib/queries';
import type { CopilotResult, Item } from '@/lib/types';

const BUTTONS: Array<{ action: string; label: string }> = [
  { action: 'summarize', label: 'Summarize thread' },
  { action: 'reply', label: 'Draft client reply' },
  { action: 'acceptance', label: 'Acceptance criteria' },
  { action: 'checklist', label: 'Break into checklist' },
  { action: 'similar', label: 'Find similar' },
];

const LANGUAGES = ['Arabic', 'French', 'Spanish', 'German', 'Turkish', 'Urdu', 'Hindi'];

/** Small AI helpers on one item. Drafts stay in the page until a person uses them. */
export function CopilotCard({ item }: { item: Item }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [busy, setBusy] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<CopilotResult | null>(null);
  const [language, setLanguage] = React.useState('Arabic');
  const [copied, setCopied] = React.useState(false);
  const [applying, setApplying] = React.useState(false);

  async function run(action: string, to?: string) {
    setBusy(action);
    setResult(null);
    setCopied(false);
    try {
      const next = await apiFetch<CopilotResult>('/api/assistant/copilot', {
        method: 'POST',
        body: { itemId: item.id, action, to },
      });
      setResult(next);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'The copilot could not answer. Try again.');
    } finally {
      setBusy(null);
    }
  }

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['item'] }),
      invalidateWork(queryClient),
    ]);
  }

  async function copy() {
    if (!result?.result) return;
    try {
      await navigator.clipboard.writeText(result.result);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Could not copy. Select the text and copy it by hand.');
    }
  }

  async function addAsComment() {
    if (!result?.result) return;
    const internal = result.kind !== 'reply';
    setApplying(true);
    try {
      await apiFetch(`/api/items/${item.id}/comments`, {
        method: 'POST',
        body: { body: result.result, internal },
      });
      await refresh();
      toast.success(internal ? 'Added to the comments as an internal note.' : 'Added to the comments as a public reply.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'The comment did not save.');
    } finally {
      setApplying(false);
    }
  }

  async function addChecklist() {
    const steps = result?.steps ?? [];
    if (steps.length === 0) return;
    setApplying(true);
    try {
      const existing = item.checklist ?? [];
      const merged = [
        ...existing,
        ...steps.map((text) => ({ id: Math.random().toString(16).slice(2, 10), text, done: false })),
      ];
      await apiFetch(`/api/items/${item.id}`, { method: 'PATCH', body: { checklist: merged } });
      await refresh();
      toast.success(`${steps.length} step${steps.length === 1 ? '' : 's'} added to the checklist.`);
      setResult(null);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'The checklist did not save.');
    } finally {
      setApplying(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="size-3.5 text-accent" aria-hidden />
          Copilot
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {BUTTONS.map((button) => (
            <Button
              key={button.action}
              size="sm"
              variant="secondary"
              className="h-7"
              loading={busy === button.action}
              disabled={busy !== null}
              onClick={() => void run(button.action)}
            >
              {button.label}
            </Button>
          ))}
          <span className="flex items-center gap-1">
            <Button
              size="sm"
              variant="secondary"
              className="h-7"
              loading={busy === 'translate'}
              disabled={busy !== null}
              onClick={() => void run('translate', language)}
            >
              Translate
            </Button>
            <Select
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
              className="h-7 w-24 text-[11.5px]"
              aria-label="Target language"
            >
              {LANGUAGES.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Select>
          </span>
        </div>

        {result ? (
          <div className="rounded-[8px] border border-border bg-surface-muted/40 p-2.5">
            {result.kind === 'similar' ? (
              (result.similar ?? []).length === 0 ? (
                <p className="text-[12px] text-muted-foreground">No similar items in this workspace.</p>
              ) : (
                <ul className="space-y-1">
                  {(result.similar ?? []).map((row) => (
                    <li key={row.id} className="text-[12.5px]">
                      <Link href={row.href} className="text-accent hover:underline">
                        {row.reference}
                      </Link>{' '}
                      <span className="text-foreground-soft">{row.title}</span>
                    </li>
                  ))}
                </ul>
              )
            ) : (
              <>
                <p className="whitespace-pre-wrap break-words text-[12.5px] leading-5 text-foreground-soft">
                  {result.result || (result.steps?.length ? result.steps.map((step) => `• ${step}`).join('\n') : 'No answer.')}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Button size="sm" variant="secondary" className="h-7" onClick={() => void copy()}>
                    {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                    {copied ? 'Copied' : 'Copy'}
                  </Button>
                  {result.kind === 'reply' || result.kind === 'summarize' || result.kind === 'acceptance' ? (
                    <Button size="sm" variant="secondary" className="h-7" loading={applying} onClick={() => void addAsComment()}>
                      <MessageSquarePlus className="size-3.5" aria-hidden />
                      Add as comment
                    </Button>
                  ) : null}
                  {result.kind === 'checklist' && (result.steps?.length ?? 0) > 0 ? (
                    <Button size="sm" variant="secondary" className="h-7" loading={applying} onClick={() => void addChecklist()}>
                      <ListPlus className="size-3.5" aria-hidden />
                      Add {result.steps?.length} steps to checklist
                    </Button>
                  ) : null}
                </div>
                {result.kind === 'reply' ? (                  <p className="mt-1.5 text-[11px] text-muted-foreground">
                    Nothing is sent by email. Use Copy or add it as a comment for the client.
                  </p>
                ) : null}
              </>
            )}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
