'use client';

import { Bookmark, Save, Trash2 } from 'lucide-react';
import * as React from 'react';

import { useSession } from '@/components/session-provider';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Select } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { Tooltip } from '@/components/ui/tooltip';
import type { FeedFilter } from '@/components/work/item-filters';

const STORAGE_KEY = 'saqrih-views';

type SavedView = { id: string; name: string; filter: FeedFilter };

function readAll(): Record<string, SavedView[]> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, SavedView[]>) : {};
  } catch {
    return {};
  }
}

function writeAll(all: Record<string, SavedView[]>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Private mode can block storage. The view just does not stick.
  }
}

/**
 * Saved board and list filters, kept in this browser per workspace.
 * No server change: a view is just a named set of filters.
 */
export function SavedViews({
  filter,
  onApply,
}: {
  filter: FeedFilter;
  onApply: (filter: FeedFilter) => void;
}) {
  const { workspace } = useSession();
  const workspaceId = workspace?.id ?? 'none';
  const toast = useToast();
  const [views, setViews] = React.useState<SavedView[]>([]);
  const [selected, setSelected] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [name, setName] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setViews(readAll()[workspaceId] ?? []);
    setSelected('');
  }, [workspaceId]);

  const hasFilter =
    Boolean(filter.status) ||
    Boolean(filter.assigneeId) ||
    Boolean(filter.priority) ||
    Boolean(filter.projectId) ||
    Boolean(filter.overdue) ||
    Boolean(filter.unassigned) ||
    Boolean(filter.q);

  function apply(id: string) {
    setSelected(id);
    const view = views.find((entry) => entry.id === id);
    if (view) onApply({ ...view.filter });
  }

  function save() {
    const clean = name.trim();
    if (!clean) {
      setError('Give the view a name, so you know what it shows.');
      return;
    }
    const all = readAll();
    const list = all[workspaceId] ?? [];
    const next: SavedView = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: clean.slice(0, 40),
      filter,
    };
    // Same name: replace it, so saving twice does not make twins.
    const merged = [...list.filter((entry) => entry.name.toLowerCase() !== clean.toLowerCase()), next];
    all[workspaceId] = merged;
    writeAll(all);
    setViews(merged);
    setSelected(next.id);
    setSaving(false);
    setName('');
    setError(null);
    toast.success(`View "${next.name}" saved.`);
  }

  function remove() {
    if (!selected) return;
    const all = readAll();
    const list = all[workspaceId] ?? [];
    const target = list.find((entry) => entry.id === selected);
    const merged = list.filter((entry) => entry.id !== selected);
    all[workspaceId] = merged;
    writeAll(all);
    setViews(merged);
    setSelected('');
    if (target) toast.success(`View "${target.name}" removed.`);
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Bookmark className="hidden size-3.5 text-muted-foreground sm:block" aria-hidden />
      <Select
        value={selected}
        onChange={(event) => apply(event.target.value)}
        className="h-8 w-40 text-[12px]"
        aria-label="Saved views"
      >
        <option value="">Saved views</option>
        {views.map((view) => (
          <option key={view.id} value={view.id}>
            {view.name}
          </option>
        ))}
      </Select>

      <Button
        size="sm"
        variant="secondary"
        className="h-8"
        disabled={!hasFilter}
        title={hasFilter ? 'Save these filters' : 'Pick some filters first'}
        onClick={() => {
          setName('');
          setError(null);
          setSaving(true);
        }}
      >
        <Save className="size-3.5" aria-hidden />
        Save view
      </Button>

      {selected ? (
        <Tooltip label="Delete the selected saved view" side="bottom">
          <button
            type="button"
            onClick={() => remove()}
            className="flex h-8 items-center justify-center rounded-[8px] px-2 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-danger"
            aria-label="Delete the selected saved view"
          >
            <Trash2 className="size-3.5" aria-hidden />
          </button>
        </Tooltip>
      ) : null}

      <Dialog
        open={saving}
        onClose={() => setSaving(false)}
        title="Save this view"
        description="It keeps the current filters. Only you see it, in this browser."
        size="sm"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setSaving(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={save}>
              Save view
            </Button>
          </>
        }
      >
        <Field label="View name" htmlFor="view-name" error={error ?? undefined}>
          <Input
            id="view-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') save();
            }}
            invalid={Boolean(error)}
            placeholder="My overdue tasks"
            autoFocus
          />
        </Field>
      </Dialog>
    </div>
  );
}
