'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check, KeyRound } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import * as React from 'react';

import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { apiFetch, ApiError } from '@/lib/api';

type Preview = { name: string; email: string; expired: boolean; used: boolean };

/** A one-time reset link made by an admin. The person chooses a new password here. */
export default function ResetPasswordPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? '';
  const reduced = useReducedMotion();

  const [preview, setPreview] = React.useState<Preview | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [form, setForm] = React.useState({ password: '', confirm: '' });
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [done, setDone] = React.useState(false);

  React.useEffect(() => {
    if (!token) return;
    apiFetch<Preview>(`/api/auth/reset/${token}`, { noWorkspace: true })
      .then(setPreview)
      .catch((caught: unknown) =>
        setLoadError(
          caught instanceof ApiError
            ? caught.message
            : 'We could not read this reset link. Ask for a new one.',
        ),
      );
  }, [token]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (form.password.length < 8) {
      setError('Use at least 8 characters.');
      return;
    }
    if (!/[a-zA-Z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      setError('Add at least one letter and one number.');
      return;
    }
    if (form.password !== form.confirm) {
      setError('The two passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      await apiFetch(`/api/auth/reset/${token}`, {
        method: 'POST',
        noWorkspace: true,
        body: { password: form.password },
      });
      setDone(true);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'We could not save the new password. Try again.');
      setBusy(false);
    }
  }

  if (loadError) {
    return (
      <div className="text-center">
        <p className="text-[15px] font-semibold">This reset link cannot be used</p>
        <p className="mt-2 text-[13px] leading-5 text-muted-foreground">{loadError}</p>
        <Link href="/login" className="mt-4 inline-block text-[13px] font-medium text-accent hover:underline">
          Go to sign in
        </Link>
      </div>
    );
  }

  if (!preview) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    );
  }

  if (preview.used || preview.expired) {
    return (
      <div className="text-center">
        <p className="text-[15px] font-semibold">
          {preview.used ? 'This reset link was already used' : 'This reset link has expired'}
        </p>
        <p className="mt-2 text-[13px] leading-5 text-muted-foreground">
          Reset links work once, for 24 hours. Ask an admin in your workspace for a new one.
        </p>
        <Link href="/login" className="mt-4 inline-block text-[13px] font-medium text-accent hover:underline">
          Go to sign in
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <motion.div
        initial={reduced ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="text-center"
      >
        <span className="mx-auto flex size-10 items-center justify-center rounded-full bg-success-soft text-success">
          <Check className="size-5" aria-hidden />
        </span>
        <h1 className="mt-4 text-[17px] font-semibold tracking-[-0.02em]">Password updated</h1>
        <p className="mt-2 text-[13px] leading-5 text-muted-foreground">
          Sign in with your new password. This link no longer works.
        </p>
        <Link
          href="/login"
          className="mt-5 inline-flex h-9 items-center justify-center rounded-[8px] bg-accent px-4 text-[13px] font-medium text-accent-foreground hover:bg-accent-hover"
        >
          Go to sign in
          <ArrowRight className="ml-1.5 size-3.5" aria-hidden />
        </Link>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <span className="flex size-9 items-center justify-center rounded-[9px] border border-border bg-surface-muted text-muted-foreground">
        <KeyRound className="size-4" aria-hidden />
      </span>
      <h1 className="mt-4 text-[19px] font-semibold tracking-[-0.02em]">Choose a new password</h1>
      <p className="mt-1 text-[13px] leading-5 text-muted-foreground">
        For <span className="font-medium text-foreground-soft">{preview.email}</span>. At least 8
        characters, with a letter and a number.
      </p>

      <form onSubmit={submit} className="mt-5 space-y-3.5" noValidate>
        <Field label="New password" htmlFor="new-password">
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
            invalid={Boolean(error)}
            autoFocus
          />
        </Field>
        <Field label="Type it again" htmlFor="confirm-password" error={error ?? undefined}>
          <Input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            value={form.confirm}
            onChange={(event) => setForm((current) => ({ ...current, confirm: event.target.value }))}
            invalid={Boolean(error)}
          />
        </Field>

        <Button type="submit" className="w-full" size="lg" loading={busy}>
          Save new password
          <ArrowRight className="size-3.5" aria-hidden />
        </Button>
      </form>
    </motion.div>
  );
}
