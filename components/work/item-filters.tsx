'use client';

import { Search, SlidersHorizontal, X } from 'lucide-react';
import * as React from 'react';

import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/field';
import { usePeople } from '@/lib/queries';
import { cn } from '@/lib/utils';

export type FeedFilter = {
  status?: string;
  assigneeId?: string;
  priority?: string;
  projectId?: string;
  q?: string;
  overdue?: boolean;
  unassigned?: boolean;
  sla?: string;
};

/** A search box and a few switches. No filter panel the person has to learn. */
export function ItemFilters({
  filter,
  onChange,
  statuses,
  projects,
  showAssignee = true,
}: {
  filter: FeedFilter;
  onChange: (next: FeedFilter) => void;
  statuses: Array<{ value: string; label: string }>;
  projects?: Array<{ id: string; name: string }>;
  showAssignee?: boolean;
}) {
  const { data } = usePeople();
  const [open, setOpen] = React.useState(false);
  const [term, setTerm] = React.useState(filter.q ?? '');

  React.useEffect(() => {
    const timer = setTimeout(() => {
      if ((filter.q ?? '') !== term) onChange({ ...filter, q: term || undefined });
    }, 250);
    return () => clearTimeout(timer);
  }, [term, filter, onChange]);

  // A saved view (or Clear) can change the search words from outside. Keep the box in step.
  React.useEffect(() => {
    setTerm((current) => (current === (filter.q ?? '') ? current : (filter.q ?? '')));
  }, [filter.q]);

  const activeCount =
    (filter.status ? 1 : 0) +
    (filter.assigneeId ? 1 : 0) +
    (filter.priority ? 1 : 0) +
    (filter.projectId ? 1 : 0) +
    (filter.overdue ? 1 : 0) +
    (filter.unassigned ? 1 : 0) +
    (filter.sla ? 1 : 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-40 flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Search by title or reference…"
            className="h-8 pl-8"
          />
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className={cn(
            'flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-[12.5px] transition-colors',
            open || activeCount > 0
              ? 'border-accent/40 bg-accent-soft text-accent'
              : 'border-border bg-surface text-foreground-soft hover:bg-surface-muted',
          )}
          aria-expanded={open}
        >
          <SlidersHorizontal className="size-3.5" aria-hidden />
          Filters
          {activeCount > 0 ? (
            <span className="rounded-full bg-accent px-1.5 text-[10px] font-medium text-accent-foreground">
              {activeCount}
            </span>
          ) : null}
        </button>

        {activeCount > 0 ? (
          <button
            type="button"
            onClick={() => onChange({})}
            className="flex h-8 items-center gap-1 rounded-[8px] px-2 text-[12px] text-muted-foreground hover:text-foreground"
          >
            <X className="size-3" aria-hidden />
            Clear
          </button>
        ) : null}
      </div>

      {open ? (
        <div className="grid gap-2 rounded-[10px] border border-border bg-surface-muted/40 p-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1">
            <span className="text-[11.5px] text-muted-foreground">Status</span>
            <Select
              value={filter.status ?? ''}
              onChange={(event) => onChange({ ...filter, status: event.target.value || undefined })}
              className="h-8 bg-surface"
            >
              <option value="">Any</option>
              {statuses.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </Select>
          </label>

          {showAssignee ? (
            <label className="space-y-1">
              <span className="text-[11.5px] text-muted-foreground">Assignee</span>
              <Select
                value={filter.assigneeId ?? ''}
                onChange={(event) => onChange({ ...filter, assigneeId: event.target.value || undefined })}
                className="h-8 bg-surface"
              >
                <option value="">Anyone</option>
                <option value="me">Assigned to me</option>
                {(data?.people ?? []).map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </Select>
            </label>
          ) : null}

          <label className="space-y-1">
            <span className="text-[11.5px] text-muted-foreground">Priority</span>
            <Select
              value={filter.priority ?? ''}
              onChange={(event) => onChange({ ...filter, priority: event.target.value || undefined })}
              className="h-8 bg-surface"
            >
              <option value="">Any</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="normal">Normal</option>
              <option value="low">Low</option>
            </Select>
          </label>

          {projects ? (
            <label className="space-y-1">
              <span className="text-[11.5px] text-muted-foreground">Project</span>
              <Select
                value={filter.projectId ?? ''}
                onChange={(event) => onChange({ ...filter, projectId: event.target.value || undefined })}
                className="h-8 bg-surface"
              >
                <option value="">Any</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </Select>
            </label>
          ) : null}

          <label className="space-y-1">
            <span className="text-[11.5px] text-muted-foreground">SLA</span>
            <Select
              value={filter.sla ?? ''}
              onChange={(event) => onChange({ ...filter, sla: event.target.value || undefined })}
              className="h-8 bg-surface"
            >
              <option value="">Any</option>
              <option value="at_risk">At risk</option>
              <option value="breached">Breached</option>
            </Select>
          </label>

          <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
            <label className="flex items-center gap-1.5 text-[12px] text-foreground-soft">
              <input
                type="checkbox"
                checked={Boolean(filter.overdue)}
                onChange={(event) => onChange({ ...filter, overdue: event.target.checked || undefined })}
                className="size-3.5 accent-[var(--accent)]"
              />
              Overdue only
            </label>
            {showAssignee ? (
              <label className="flex items-center gap-1.5 text-[12px] text-foreground-soft">
                <input
                  type="checkbox"
                  checked={Boolean(filter.unassigned)}
                  onChange={(event) =>
                    onChange({ ...filter, unassigned: event.target.checked || undefined })
                  }
                  className="size-3.5 accent-[var(--accent)]"
                />
                Nobody assigned
              </label>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
