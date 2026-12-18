'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, FileText, Printer, Sparkles, Trash2 } from 'lucide-react';
import * as React from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';
import { useClients, useProjects } from '@/lib/queries';
import type { SavedBrief } from '@/lib/types';
import { timeAgo } from '@/lib/utils';

const KINDS: Array<{ value: 'team' | 'client' | 'project'; label: string }> = [
  { value: 'team', label: 'Team brief' },
  { value: 'client', label: 'Client account review' },
  { value: 'project', label: 'Project status' },
];

/** One button makes a shareable brief from live data, with AI when it is on. */
export function BriefMeCard() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: clients } = useClients();
  const { data: projects } = useProjects();
  const [kind, setKind] = React.useState<'team' | 'client' | 'project'>('team');
  const [refId, setRefId] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [current, setCurrent] = React.useState<{ brief: SavedBrief; source: 'ai' | 'data' | null } | null>(null);
  const [copied, setCopied] = React.useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['briefs'],
    queryFn: () => apiFetch<{ briefs: SavedBrief[] }>('/api/reports/briefs'),
  });
  const briefs = data?.briefs ?? [];

  async function generate() {
    if (kind !== 'team' && !refId) {
      toast.error(kind === 'client' ? 'Pick a client first.' : 'Pick a project first.');
      return;
    }
    setBusy(true);
    setCopied(false);
    try {
      const result = await apiFetch<{ brief: SavedBrief; source: 'ai' | 'data' }>('/api/reports/brief', {
        method: 'POST',
        body: { kind, refId: kind === 'team' ? null : refId },
      });
      setCurrent(result);
      await queryClient.invalidateQueries({ queryKey: ['briefs'] });
      toast.success('Brief is ready.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'The brief could not be made.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    try {
      await apiFetch(`/api/reports/briefs/${id}`, { method: 'DELETE' });
      if (current?.brief.id === id) setCurrent(null);
      await queryClient.invalidateQueries({ queryKey: ['briefs'] });
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not delete the brief.');
    }
  }

  async function copy() {
    if (!current) return;
    try {
      await navigator.clipboard.writeText(`${current.brief.title}\n\n${current.brief.body}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Could not copy. Select the text and copy it by hand.');
    }
  }

  function print(brief: SavedBrief) {
    const win = window.open('', '_blank', 'width=760,height=900');
    if (!win) {
      toast.error('The print window was blocked. Allow pop-ups for this site.');
      return;
    }
    const safe = brief.body.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    win.document.write(
      `<!doctype html><html><head><title>${brief.title}</title><style>body{font:14px/1.6 system-ui,sans-serif;color:#111;padding:32px;white-space:pre-wrap}h1{font-size:20px;margin:0 0 16px}small{color:#666}</style></head><body><h1>${brief.title}</h1><small>${new Date(brief.createdAt).toLocaleString()} · ${brief.createdBy ?? ''}</small><br><br>${safe}</body></html>`,
    );
    win.document.close();
    win.focus();
    win.print();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="size-3.5 text-accent" aria-hidden />
          Brief me
        </CardTitle>
        <CardDescription>
          One click turns live numbers into a short status brief. Copy it, print it, or keep it here.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={kind}
            onChange={(event) => {
              setKind(event.target.value as 'team' | 'client' | 'project');
              setRefId('');
            }}
            className="h-8 w-44"
            aria-label="Brief kind"
          >
            {KINDS.map((row) => (
              <option key={row.value} value={row.value}>
                {row.label}
              </option>
            ))}
          </Select>
          {kind === 'client' ? (
            <Select value={refId} onChange={(event) => setRefId(event.target.value)} className="h-8 w-48" aria-label="Client">
              <option value="">Pick a client…</option>
              {(clients?.clients ?? []).map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                </option>
              ))}
            </Select>
          ) : null}
          {kind === 'project' ? (
            <Select value={refId} onChange={(event) => setRefId(event.target.value)} className="h-8 w-48" aria-label="Project">
              <option value="">Pick a project…</option>
              {(projects?.projects ?? []).map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </Select>
          ) : null}
          <Button size="sm" loading={busy} onClick={() => void generate()}>
            <Sparkles className="size-3.5" aria-hidden />
            Make brief
          </Button>
        </div>

        {current ? (
          <div className="rounded-[8px] border border-accent/30 bg-accent-soft/30 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12.5px] font-medium">{current.brief.title}</p>
              <div className="flex items-center gap-1.5">
                <Button size="sm" variant="secondary" className="h-7" onClick={() => void copy()}>
                  {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                  {copied ? 'Copied' : 'Copy'}
                </Button>
                <Button size="sm" variant="secondary" className="h-7" onClick={() => print(current.brief)}>
                  <Printer className="size-3.5" aria-hidden />
                  Print
                </Button>
              </div>
            </div>
            <p className="mt-2 whitespace-pre-wrap break-words text-[12.5px] leading-5 text-foreground-soft">{current.brief.body}</p>
            {current.source ? (
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                {current.source === 'ai' ? 'Written by the assistant from live data.' : 'Built from live data (assistant is off or busy).'}
              </p>
            ) : null}
          </div>
        ) : null}

        <div>
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Saved briefs</p>
          {isLoading ? (
            <Skeleton className="mt-1.5 h-12 w-full" />
          ) : briefs.length === 0 ? (
            <p className="mt-1 text-[12px] text-muted-foreground">No briefs yet. Make the first one above.</p>
          ) : (
            <ul className="mt-1.5 divide-y divide-border/70">
              {briefs.slice(0, 8).map((brief) => (
                <li key={brief.id} className="flex items-center gap-2 py-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCurrent({ brief, source: null });
                      setCopied(false);
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="block truncate text-[12.5px] hover:text-accent">{brief.title}</span>
                    <span className="block text-[11px] text-muted-foreground">
                      {brief.createdBy ?? 'Someone'} · {timeAgo(brief.createdAt)}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => print(brief)}
                    className="rounded p-1.5 text-muted-foreground hover:text-foreground"
                    aria-label={`Print ${brief.title}`}
                  >
                    <Printer className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(brief.id)}
                    className="rounded p-1.5 text-muted-foreground hover:text-danger"
                    aria-label={`Delete ${brief.title}`}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
