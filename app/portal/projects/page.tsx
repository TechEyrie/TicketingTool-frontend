'use client';

import { Check, FolderKanban } from 'lucide-react';
import * as React from 'react';

import { DeliverableStatusPill, ProjectStatusPill } from '@/components/work/pills';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { usePortalProjects } from '@/lib/queries';
import { formatDate } from '@/lib/format';

export default function PortalProjectsPage() {
  const { data, isLoading } = usePortalProjects();

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  const projects = data?.projects ?? [];

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-[19px] font-semibold tracking-[-0.02em]">Your projects</h1>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          What we are building for you, and how far along it is.
        </p>
      </header>

      {projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="When work starts, you will see it here with each deliverable and its date."
        />
      ) : (
        <ul className="space-y-3">
          {projects.map((project) => {
            const done = project.deliverables.filter((row) => row.status === 'done').length;
            const total = project.deliverables.length;
            const percent = total === 0 ? 0 : Math.round((done / total) * 100);

            return (
              <li
                key={project.id}
                className="rounded-[var(--radius)] border border-border bg-surface p-4 shadow-soft"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate text-[14px] font-semibold">{project.name}</h2>
                    <p className="mt-0.5 text-[12px] text-muted-foreground">
                      {project.dueDate ? `Due ${formatDate(project.dueDate)}` : 'No date set'}
                    </p>
                  </div>
                  <ProjectStatusPill status={project.status} />
                </div>

                {project.summary ? (
                  <p className="mt-2 text-[12.5px] leading-5 text-foreground-soft">{project.summary}</p>
                ) : null}

                <div className="mt-3">
                  <div className="flex items-center justify-between text-[11.5px] text-muted-foreground">
                    <span>
                      {done} of {total} deliverables done
                    </span>
                    <span className="tabular">{percent}%</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-sunken">
                    <div
                      className="h-full rounded-full bg-accent transition-[width] duration-300"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>

                {total > 0 ? (
                  <ul className="mt-3 space-y-1.5 border-t border-border pt-2.5">
                    {project.deliverables.map((deliverable) => (
                      <li key={deliverable.id} className="flex items-center gap-2">
                        <span
                          className={
                            deliverable.status === 'done'
                              ? 'flex size-4 shrink-0 items-center justify-center rounded-full bg-success-soft text-success'
                              : 'size-4 shrink-0 rounded-full border border-border-strong'
                          }
                          aria-hidden
                        >
                          {deliverable.status === 'done' ? <Check className="size-2.5" /> : null}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[12.5px]">{deliverable.title}</span>
                        {deliverable.dueDate ? (
                          <span className="text-[11px] text-muted-foreground">
                            {formatDate(deliverable.dueDate)}
                          </span>
                        ) : null}
                        <DeliverableStatusPill status={deliverable.status} />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
