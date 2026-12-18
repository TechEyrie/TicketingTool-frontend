'use client';

import { CheckCircle2, Loader2, Send } from 'lucide-react';
import { useParams } from 'next/navigation';
import * as React from 'react';

import { API_URL } from '@/lib/api';

type PublicForm = {
  brand: { name: string; logoUrl: string | null };
  form: {
    id: string;
    title: string;
    intro: string | null;
    projects: Array<{ id: string; name: string }>;
    defaultPriority: string;
  };
};

export default function PublicIntakePage() {
  const params = useParams<{ workspace: string; form: string }>();
  const workspace = params?.workspace ?? '';
  const formKey = params?.form ?? '';
  const [data, setData] = React.useState<PublicForm | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [sending, setSending] = React.useState(false);
  const [sent, setSent] = React.useState<string | null>(null);
  const [fields, setFields] = React.useState({
    title: '',
    description: '',
    name: '',
    email: '',
    projectId: '',
    website: '',
  });

  const endpoint = React.useMemo(
    () => `${API_URL}/api/public/intake/${encodeURIComponent(workspace)}/${encodeURIComponent(formKey)}`,
    [workspace, formKey],
  );

  React.useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const response = await fetch(endpoint, { headers: { Accept: 'application/json' } });
        const payload = await response.json().catch(() => null);
        if (!alive) return;
        if (!response.ok) {
          setError(payload?.error?.message ?? 'This form is closed or does not exist.');
          return;
        }
        setData(payload as PublicForm);
      } catch {
        if (alive) setError('We could not reach the server. Check your connection and try again.');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [endpoint]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!fields.title.trim()) {
      setError('Add a short title for your request.');
      return;
    }
    if (!fields.name.trim()) {
      setError('Add your name so the team knows who to reply to.');
      return;
    }
    setSending(true);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          title: fields.title.trim(),
          description: fields.description.trim() || null,
          name: fields.name.trim(),
          email: fields.email.trim() || null,
          projectId: fields.projectId || null,
          website: fields.website,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        setError(payload?.error?.message ?? 'We could not send that request. Try again.');
        return;
      }
      setSent(payload?.reference ?? 'OK');
    } catch {
      setError('We could not reach the server. Check your connection and try again.');
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-10 text-foreground">
      <div className="w-full max-w-lg rounded-[14px] border border-border bg-surface p-6 shadow-soft">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-[13px] text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Loading form…
          </div>
        ) : sent ? (
          <div className="space-y-3 py-6 text-center">
            <CheckCircle2 className="mx-auto size-10 text-success" aria-hidden />
            <h1 className="text-[19px] font-semibold tracking-[-0.02em]">Request received</h1>
            <p className="text-[13px] text-muted-foreground">
              Your reference is <span className="font-mono font-medium text-foreground">{sent}</span>. The team
              will get back to you using the details you gave.
            </p>
            <button
              type="button"
              onClick={() => {
                setSent(null);
                setFields({ title: '', description: '', name: '', email: '', projectId: '', website: '' });
              }}
              className="text-[12.5px] font-medium text-accent hover:underline"
            >
              Send another request
            </button>
          </div>
        ) : error && !data ? (
          <div className="space-y-2 py-10 text-center">
            <h1 className="text-[17px] font-semibold">This form is not available</h1>
            <p className="text-[13px] text-muted-foreground">{error}</p>
          </div>
        ) : data ? (
          <>
            <header className="mb-5 space-y-2">
              <div className="flex items-center gap-2.5">
                {data.brand.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={data.brand.logoUrl} alt="" className="size-8 rounded-[8px] object-cover" />
                ) : null}
                <span className="text-[12px] font-medium text-muted-foreground">{data.brand.name}</span>
              </div>
              <h1 className="text-[20px] font-semibold leading-7 tracking-[-0.02em]">{data.form.title}</h1>
              {data.form.intro ? (
                <p className="whitespace-pre-wrap text-[13px] leading-5 text-muted-foreground">{data.form.intro}</p>
              ) : null}
            </header>

            <form onSubmit={submit} className="space-y-3.5">
              <label className="block">
                <span className="mb-1 block text-[12px] font-medium">What do you need?</span>
                <input
                  value={fields.title}
                  onChange={(event) => setFields((current) => ({ ...current, title: event.target.value }))}
                  maxLength={200}
                  placeholder="Short title of your request"
                  className="h-9 w-full rounded-[8px] border border-border bg-surface px-3 text-[13px] outline-none focus:border-accent"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[12px] font-medium">Details</span>
                <textarea
                  value={fields.description}
                  onChange={(event) => setFields((current) => ({ ...current, description: event.target.value }))}
                  rows={5}
                  maxLength={20000}
                  placeholder="Tell us what happened, what you tried, and anything else that helps."
                  className="w-full rounded-[8px] border border-border bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-[12px] font-medium">Your name</span>
                  <input
                    value={fields.name}
                    onChange={(event) => setFields((current) => ({ ...current, name: event.target.value }))}
                    maxLength={120}
                    className="h-9 w-full rounded-[8px] border border-border bg-surface px-3 text-[13px] outline-none focus:border-accent"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[12px] font-medium">Email (optional)</span>
                  <input
                    type="email"
                    value={fields.email}
                    onChange={(event) => setFields((current) => ({ ...current, email: event.target.value }))}
                    maxLength={200}
                    className="h-9 w-full rounded-[8px] border border-border bg-surface px-3 text-[13px] outline-none focus:border-accent"
                  />
                </label>
              </div>
              {data.form.projects.length > 0 ? (
                <label className="block">
                  <span className="mb-1 block text-[12px] font-medium">Project (optional)</span>
                  <select
                    value={fields.projectId}
                    onChange={(event) => setFields((current) => ({ ...current, projectId: event.target.value }))}
                    className="h-9 w-full rounded-[8px] border border-border bg-surface px-3 text-[13px] outline-none focus:border-accent"
                  >
                    <option value="">Not sure / general</option>
                    {data.form.projects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              {/* Honeypot: hidden from people, filled by bots. */}
              <label className="hidden" aria-hidden>
                Website
                <input
                  tabIndex={-1}
                  autoComplete="off"
                  value={fields.website}
                  onChange={(event) => setFields((current) => ({ ...current, website: event.target.value }))}
                />
              </label>

              {error ? <p className="text-[12px] text-danger">{error}</p> : null}

              <button
                type="submit"
                disabled={sending}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-[8px] bg-accent px-3 text-[13px] font-medium text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {sending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Send className="size-3.5" aria-hidden />}
                Send request
              </button>
              <p className="text-center text-[11px] text-muted-foreground">
                No account needed. Your request goes straight to the team.
              </p>
            </form>
          </>
        ) : null}
      </div>
    </main>
  );
}
