'use client';

import { FolderKanban, Plus } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';

import { ProjectDialog } from '@/components/projects/project-dialog';
import { ProjectStatusPill } from '@/components/work/pills';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Select } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { useProjects } from '@/lib/queries';
import { formatShortDate } from '@/lib/format';

export default function ProjectsPage() {
  const [creating, setCreating] = React.useState(false);
  const [status, setStatus] = React.useState('all');
  const [clientId, setClientId] = React.useState('');
  const { data, isLoading, isError, refetch } = useProjects();

  React.useEffect(() => {
    const value = new URLSearchParams(window.location.search).get('client');
    if (value) setClientId(value);
  }, []);

  const projects = React.useMemo(() => {
    return (data?.projects ?? [])
      .filter((project) => !project.archivedAt)
      .filter((project) => (status === 'all' ? true : project.status === status))
      .filter((project) => (clientId ? project.clientId === clientId : true));
  }, [data, status, clientId]);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-semibold tracking-[-0.02em]">Projects</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Deliverables, tasks and the client, in one place.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="h-8 w-32 text-[12.5px]"
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            <option value="planning">Planning</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="done">Done</option>
          </Select>
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus className="size-3.5" aria-hidden />
            New project
          </Button>
        </div>
      </header>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-36 w-full" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-[var(--radius)] border border-border bg-surface p-6 text-center">
          <p className="text-[13.5px] font-medium">We could not load the projects</p>
          <Button size="sm" variant="secondary" className="mt-3" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={status === 'all' && !clientId ? 'No projects yet' : 'Nothing matches these filters'}
          description={
            status === 'all' && !clientId
              ? 'Start with one project. Add its deliverables, then the tasks that finish them.'
              : 'Change the status, or clear the client filter.'
          }
          action={
            <Button size="sm" onClick={() => setCreating(true)}>
              Create a project
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {projects.map((project) => {
            const total = project.deliverableCount ?? 0;
            const done = project.deliverableDone ?? 0;
            const percent = total === 0 ? 0 : Math.round((done / total) * 100);

            return (
              <li key={project.id}>
                <Link
                  href={`/projects/${project.id}`}
                  className="flex h-full flex-col rounded-[var(--radius)] border border-border bg-surface p-4 shadow-soft transition-colors hover:border-border-strong"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold">{project.name}</p>
                      <p className="truncate text-[12px] text-muted-foreground">
                        {project.client?.name ?? 'Internal project'}
                      </p>
                    </div>
                    <ProjectStatusPill status={project.status} />
                  </div>

                  <p className="mt-2 line-clamp-2 text-[12.5px] leading-5 text-muted-foreground">
                    {project.summary || 'No summary yet.'}
                  </p>

                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11.5px] text-muted-foreground">
                      <span>
                        {done}/{total} deliverables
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

                  <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5">
                    <span className="text-[11.5px] text-muted-foreground">
                      {project.openCount ?? 0} open · {project.itemCount ?? 0} total
                    </span>
                    <span className="flex items-center gap-2">
                      {project.dueDate ? (
                        <span className="text-[11.5px] text-muted-foreground">
                          {formatShortDate(project.dueDate)}
                        </span>
                      ) : null}
                      {project.lead ? (
                        <Avatar name={project.lead.name} src={project.lead.avatarUrl} size="xs" />
                      ) : null}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <ProjectDialog
        open={creating}
        onClose={() => setCreating(false)}
        defaultClientId={clientId || undefined}
      />
    </div>
  );
}
