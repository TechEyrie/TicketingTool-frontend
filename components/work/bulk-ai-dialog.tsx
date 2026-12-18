'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import * as React from 'react';

import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';
import { invalidateWork } from '@/lib/queries';
import type { BulkPreviewResponse } from '@/lib/types';

function showValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'none';
  if (Array.isArray(value)) return value.join(', ') || 'none';
  const text = String(value);
  if (/^\d{4}-\d{2}-\d{2}T/.test(text)) return text.slice(0, 10);
  return text;
}

/**
 * Ask AI to change the selected items. The preview shows before → after for each
 * row with checkboxes; nothing is saved until Apply. Undo puts the old values back.
 */
export function BulkAiDialog({
  open,
  ids,
  onClose,
  onDone,
}: {
  open: boolean;
  ids: string[];
  onClose: () => void;
  onDone?: () => void;
}) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [instruction, setInstruction] = React.useState('');
  const [preview, setPreview] = React.useState<BulkPreviewResponse | null>(null);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [busy, setBusy] = React.useState<'preview' | 'apply' | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setInstruction('');
    setPreview(null);
    setSelected(new Set());
    setBusy(null);
    setError(null);
    setNotice(null);
  }, [open]);

  async function makePreview(event: React.FormEvent) {
    event.preventDefault();
    if (!instruction.trim()) {
      setError('Say what should change on the selected items.');
      return;
    }
    setBusy('preview');
    setError(null);
    setPreview(null);
    try {
      const result = await apiFetch<BulkPreviewResponse>('/api/assistant/bulk-preview', {
        method: 'POST',
        body: { ids: ids.slice(0, 500), instruction: instruction.trim() },
      });
      setPreview(result);
      setSelected(new Set(result.rows.map((row) => row.id)));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'The preview did not finish. Try again.');
    } finally {
      setBusy(null);
    }
  }

  async function apply() {
    if (!preview) return;
    if (selected.size === 0) {
      setError('Keep at least one row ticked to apply.');
      return;
    }
    setBusy('apply');
    setError(null);
    try {
      const result = await apiFetch<{ updated: number; undo: Array<{ id: string; values: Record<string, unknown> }> }>(
        '/api/assistant/bulk-apply',
        { method: 'POST', body: { previewId: preview.previewId, ids: [...selected] } },
      );
      await invalidateWork(queryClient);
      setPreview(null);
      onDone?.();
      onClose();
      toast.success(`${result.updated} item${result.updated === 1 ? '' : 's'} updated.`, {
        label: 'Undo',
        onClick: () => {
          void apiFetch('/api/assistant/bulk-undo', { method: 'POST', body: { changes: result.undo } })
            .then(async () => {
              await invalidateWork(queryClient);
              toast.success('Bulk change undone.');
            })
            .catch((caught: unknown) =>
              toast.error(caught instanceof ApiError ? caught.message : 'We could not undo that.'),
            );
        },
      });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'The change did not save. Try again.');
    } finally {
      setBusy(null);
    }
  }

  function toggle(id: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Ask AI to change selected items"
      description={`${ids.length} item${ids.length === 1 ? '' : 's'} selected. You see every change before it is saved. Undo is offered after Apply.`}
      size="lg"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
          {preview ? (
            <Button size="sm" loading={busy === 'apply'} onClick={() => void apply()}>
              Apply {selected.size} change{selected.size === 1 ? '' : 's'}
            </Button>
          ) : (
            <Button size="sm" loading={busy === 'preview'} onClick={(event) => void makePreview(event)}>
              <Sparkles className="size-3.5" aria-hidden />
              Preview changes
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-3">
        <form onSubmit={makePreview} className="space-y-2">
          <label className="block">
            <span className="mb-1 block text-[12px] font-medium">What should change?</span>
            <Textarea
              value={instruction}
              onChange={(event) => setInstruction(event.target.value)}
              placeholder="For example: set priority to high for anything about the login page, or assign the billing items to Dana and tag them billing."
              className="min-h-20"
            />
          </label>
          <p className="text-[11.5px] leading-4 text-muted-foreground">
            Allowed fields: status, priority, assignee, due date, project and tags. The assistant never deletes items.
          </p>
        </form>

        {error ? <p className="rounded-[8px] border border-danger/30 bg-danger-soft px-3 py-2 text-[12px] text-danger">{error}</p> : null}
        {notice ? <p className="text-[12px] text-muted-foreground">{notice}</p> : null}

        {busy === 'preview' ? (
          <p className="text-[12.5px] text-muted-foreground">Reading the selected items in chunks of 100…</p>
        ) : null}

        {preview ? (
          <div className="space-y-3">
            {preview.rows.length === 0 ? (
              <p className="rounded-[8px] border border-border bg-surface-muted/40 px-3 py-2 text-[12.5px] text-muted-foreground">
                The assistant proposed no changes for these items. Try a clearer instruction.
              </p>
            ) : (
              <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {preview.rows.map((row) => (
                  <li key={row.id} className="flex items-start gap-2 rounded-[8px] border border-border bg-surface-muted/30 px-3 py-2">
                    <input
                      type="checkbox"
                      checked={selected.has(row.id)}
                      onChange={(event) => toggle(row.id, event.target.checked)}
                      className="mt-0.5 size-3.5 accent-[var(--accent)]"
                      aria-label={`Apply changes to ${row.reference}`}
                    />
                    <div className="min-w-0 flex-1 text-[12px]">
                      <p className="truncate font-medium">
                        <span className="font-mono text-[10.5px] text-muted-foreground">{row.reference}</span> {row.title}
                      </p>
                      <ul className="mt-1 space-y-0.5">
                        {row.fields.map((field) => (
                          <li key={field} className="leading-4 text-muted-foreground">
                            <span className="text-foreground-soft">{field}</span>:{' '}
                            <span className="line-through">{showValue(row.before[field])}</span>
                            {' → '}
                            <span className="font-medium text-foreground">{showValue(row.after[field])}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {preview.skipped.length > 0 ? (
              <div className="rounded-[8px] border border-border bg-surface px-3 py-2">
                <p className="text-[11.5px] font-medium uppercase tracking-wide text-muted-foreground">
                  Skipped ({preview.skipped.length})
                </p>
                <ul className="mt-1 max-h-28 space-y-0.5 overflow-y-auto text-[11.5px] text-muted-foreground">
                  {preview.skipped.map((row) => (
                    <li key={row.id} className="truncate">
                      <span className="font-mono text-[10.5px]">{row.reference}</span> {row.title} — {row.reason}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}
