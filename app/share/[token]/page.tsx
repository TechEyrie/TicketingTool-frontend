'use client';

import { CheckCircle2, Circle, Loader2 } from 'lucide-react';
import { useParams } from 'next/navigation';
import * as React from 'react';

import { AskBox } from '@/components/work/ask-box';
import { API_URL } from '@/lib/api';
import { statusMeta } from '@/lib/format';

type SharePayload = {
  brand: { name: string; logoUrl: string | null; supportEmail: string | null };
  client: { name: string };
  projects: Array<{
    id: string;
    name: string;
    summary: string | null;
    status: string;
    startDate: string | null;
    dueDate: string | null;
    deliverables: Array<{ id: string; title: string; status: string; dueDate: string | null }>;
  }>;
  counts: { projects: number; openRequests: number; deliverablesDone: number; deliverablesTotal: number };
  requests: Array<{ reference: string; title: string; status: string; createdAt: string }>;
  status: { score: number; level: string; note: string | null } | null;
  nextSteps: Array<{ title: string; status: string; dueDate: string | null }>;
  recentWins: Array<{ text: string; at: string | null }>;
};

function dateText(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function PublicSharePage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? '';
  const [data, setData] = React.useState<SharePayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const response = await fetch(`${API_URL}/api/public/share/${encodeURIComponent(token)}`, {
          headers: { Accept: 'application/json' },
        });
        const payload = await response.json().catch(() => null);
        if (!alive) return;
        if (!response.ok) {
          setError(payload?.error?.message ?? 'This link is not valid anymore.');
          return;
        }
        setData(payload as SharePayload);
      } catch {
        if (alive) setError('We could not reach the server. Check your connection and try again.');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [token]);

  return (
    <main className="min-h-dvh bg-canvas px-4 py-10 text-foreground">
      <div className="mx-auto max-w-3xl space-y-5">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-20 text-[13px] text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Loading progress…
          </div>
        ) : error || !data ? (
          <div className="rounded-[14px] border border-border bg-surface p-8 text-center shadow-soft">
            <h1 className="text-[18px] font-semibold">This link is not available</h1>
            <p className="mt-2 text-[13px] text-muted-foreground">{error ?? 'Ask your contact for a new link.'}</p>
          </div>
        ) : (
          <>
            <header className="rounded-[14px] border border-border bg-surface p-5 shadow-soft">
              <div className="flex items-center gap-2.5">
                {data.brand.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={data.brand.logoUrl} alt="" className="size-8 rounded-[8px] object-cover" />
                ) : null}
                <span className="text-[12.5px] font-medium text-muted-foreground">{data.brand.name}</span>
              </div>
              <h1 className="mt-3 text-[22px] font-semibold tracking-[-0.02em]">{data.client.name} · Progress</h1>
              <p className="mt-1 text-[13px] text-muted-foreground">
                A read-only snapshot of projects, deliverables and requests. It updates when you reload the page.
              </p>
              <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat label="Projects" value={data.counts.projects} />
                <Stat label="Open requests" value={data.counts.openRequests} />
                <Stat label="Deliverables done" value={data.counts.deliverablesDone} />
                <Stat label="Deliverables total" value={data.counts.deliverablesTotal} />
              </dl>
            </header>

            {data.status || data.nextSteps.length > 0 || data.recentWins.length > 0 ? (
              <section className="grid gap-4 rounded-[14px] border border-border bg-surface p-5 shadow-soft sm:grid-cols-2">
                {data.status ? (
                  <div className="sm:col-span-2">
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Account health</p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-[15px] font-semibold">
                      {data.status.score}/100
                      <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10.5px] font-medium capitalize text-muted-foreground">
                        {data.status.level}
                      </span>
                    </p>
                    {data.status.note ? <p className="mt-1 text-[12.5px] text-muted-foreground">{data.status.note}</p> : null}
                  </div>
                ) : null}
                {data.nextSteps.length > 0 ? (
                  <div>
                    <h2 className="text-[13px] font-semibold">Next steps</h2>
                    <ul className="mt-2 space-y-1.5">
                      {data.nextSteps.map((step, index) => (
                        <li key={index} className="flex items-start gap-2 text-[12.5px]">
                          <Circle className="mt-0.5 size-3 shrink-0 text-muted-foreground" aria-hidden />
                          <span className="flex-1">
                            {step.title}
                            <span className="block text-[11px] text-muted-foreground">
                              {statusMeta(step.status).label}
                              {step.dueDate ? ` · ${dateText(step.dueDate)}` : ''}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {data.recentWins.length > 0 ? (
                  <div>
                    <h2 className="text-[13px] font-semibold">Recent wins</h2>
                    <ul className="mt-2 space-y-1.5">
                      {data.recentWins.map((win, index) => (
                        <li key={index} className="flex items-start gap-2 text-[12.5px]">
                          <CheckCircle2 className="mt-0.5 size-3 shrink-0 text-success" aria-hidden />
                          <span className="flex-1">
                            {win.text}
                            {win.at ? <span className="block text-[11px] text-muted-foreground">{dateText(win.at)}</span> : null}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </section>
            ) : null}

            {data.projects.length === 0 ? (
              <div className="rounded-[14px] border border-border bg-surface p-8 text-center text-[13px] text-muted-foreground">
                No projects are shared yet.
              </div>
            ) : (
              data.projects.map((project) => (
                <section key={project.id} className="rounded-[14px] border border-border bg-surface p-5 shadow-soft">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-[15px] font-semibold">{project.name}</h2>
                      {project.summary ? (
                        <p className="mt-1 text-[12.5px] leading-5 text-muted-foreground">{project.summary}</p>
                      ) : null}
                    </div>
                    <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10.5px] font-medium text-muted-foreground">
                      {statusMeta(project.status).label}
                    </span>
                  </div>
                  <p className="mt-2 text-[11.5px] text-muted-foreground">
                    {project.startDate ? `Started ${dateText(project.startDate)}` : ''}
                    {project.startDate && project.dueDate ? ' · ' : ''}
                    {project.dueDate ? `Due ${dateText(project.dueDate)}` : ''}
                  </p>
                  {project.deliverables.length > 0 ? (
                    <ul className="mt-3 divide-y divide-border/70 border-t border-border/70">
                      {project.deliverables.map((deliverable) => {
                        const done = deliverable.status === 'done';
                        return (
                          <li key={deliverable.id} className="flex items-center gap-2 py-2 text-[12.5px]">
                            {done ? (
                              <CheckCircle2 className="size-3.5 shrink-0 text-success" aria-hidden />
                            ) : (
                              <Circle className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                            )}
                            <span className={done ? 'flex-1 text-muted-foreground line-through' : 'flex-1'}>
                              {deliverable.title}
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                              {done ? 'Done' : statusMeta(deliverable.status).label}
                              {deliverable.dueDate ? ` · ${dateText(deliverable.dueDate)}` : ''}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="mt-3 text-[12px] text-muted-foreground">No deliverables listed.</p>
                  )}
                </section>
              ))
            )}

            {data.requests.length > 0 ? (
              <section className="rounded-[14px] border border-border bg-surface p-5 shadow-soft">
                <h2 className="text-[15px] font-semibold">Requests</h2>
                <ul className="mt-2 divide-y divide-border/70">
                  {data.requests.map((request) => (
                    <li key={request.reference} className="flex items-center gap-2 py-2 text-[12.5px]">
                      <span className="font-mono text-[11px] text-muted-foreground">{request.reference}</span>
                      <span className="min-w-0 flex-1 truncate">{request.title}</span>
                      <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10.5px] text-muted-foreground">
                        {statusMeta(request.status).label}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <AskBox
              title="Ask about this project"
              description="Ask a plain question about progress, next steps or requests. Answers use only what is on this page."
              placeholder="For example: What is the next step?"
              ask={async (question) => {
                const response = await fetch(`${API_URL}/api/public/share/${encodeURIComponent(token)}/ask`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                  body: JSON.stringify({ question }),
                });
                const payload = await response.json().catch(() => null);
                if (!response.ok) throw new Error(payload?.error?.message ?? 'Could not answer right now.');
                return String(payload?.answer ?? '');
              }}
            />

            {data.brand.supportEmail ? (
              <p className="pb-2 text-center text-[11.5px] text-muted-foreground">
                Questions? Write to {data.brand.supportEmail}
              </p>
            ) : null}
          </>
        )}
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-[8px] border border-border bg-surface-muted/30 px-2.5 py-2">
      <dt className="text-[10.5px] uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="tabular mt-0.5 text-[16px] font-semibold">{value}</dd>
    </div>
  );
}
