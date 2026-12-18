'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Building2 } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import * as React from 'react';

import { useSession } from '@/components/session-provider';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';
import type { Role, Session } from '@/lib/types';
import { ROLE_META } from '@/lib/format';

type Preview = {
  workspaceName: string;
  brandName: string | null;
  email: string;
  role: Role;
  expired: boolean;
  needsAccount: boolean;
};

export default function JoinPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? '';
  const router = useRouter();
  const reduced = useReducedMotion();
  const toast = useToast();
  const { session, refresh } = useSession();

  const [preview, setPreview] = React.useState<Preview | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [form, setForm] = React.useState({ name: '', password: '' });
  const [errors, setErrors] = React.useState<{ name?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!token) return;
    apiFetch<Preview>(`/api/invites/${token}`, { noWorkspace: true })
      .then(setPreview)
      .catch((caught: unknown) =>
        setLoadError(
          caught instanceof ApiError
            ? caught.message
            : 'We could not read this invite. Ask for a new link.',
        ),
      );
  }, [token]);

  async function accept(event: React.FormEvent) {
    event.preventDefault();
    if (!preview) return;

    const next: typeof errors = {};
    if (preview.needsAccount) {
      if (!form.name.trim()) next.name = 'Type your name.';
      if (form.password.length < 8) next.password = 'Use at least 8 characters.';
      else if (!/[a-zA-Z]/.test(form.password) || !/[0-9]/.test(form.password)) {
        next.password = 'Add at least one letter and one number.';
      }
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      const result = await apiFetch<Session>(`/api/invites/${token}`, {
        method: 'POST',
        noWorkspace: true,
        body: preview.needsAccount
          ? { name: form.name.trim(), password: form.password }
          : {},
      });
      await refresh();
      toast.success(`You are in ${preview.workspaceName}.`);
      router.push(preview.role === 'client' ? '/portal' : '/overview');
      return result;
    } catch (caught) {
      if (caught instanceof ApiError) {
        if (caught.code === 'sign_in_required') {
          setErrors({ form: 'You already have an account. Sign in first, then open this link again.' });
        } else {
          setErrors({ form: caught.message });
        }
      } else {
        setErrors({ form: 'Something went wrong. Try again.' });
      }
      setBusy(false);
    }
  }

  if (loadError) {
    return (
      <div className="text-center">
        <p className="text-[15px] font-semibold">This invite cannot be used</p>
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

  if (preview.expired) {
    return (
      <div className="text-center">
        <p className="text-[15px] font-semibold">This invite has expired</p>
        <p className="mt-2 text-[13px] leading-5 text-muted-foreground">
          Invites work for 14 days. Ask an admin in {preview.workspaceName} for a new link.
        </p>
      </div>
    );
  }

  const signedInAsSomeoneElse = session && session.user.email !== preview.email;

  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <span className="flex size-9 items-center justify-center rounded-[9px] border border-border bg-surface-muted text-muted-foreground">
        <Building2 className="size-4" aria-hidden />
      </span>

      <h1 className="mt-4 text-[19px] font-semibold tracking-[-0.02em]">
        Join {preview.brandName || preview.workspaceName}
      </h1>
      <p className="mt-1 text-[13px] leading-5 text-muted-foreground">
        You were invited as{' '}
        <span className="font-medium text-foreground-soft">{ROLE_META[preview.role] ?? preview.role}</span>{' '}
        for <span className="font-medium text-foreground-soft">{preview.email}</span>.
      </p>

      {signedInAsSomeoneElse ? (
        <div className="mt-5 rounded-[8px] border border-warning/25 bg-warning-soft px-3 py-2.5">
          <p className="text-[12.5px] leading-5 text-warning">
            You are signed in as {session?.user.email}. Sign out first, then open this link again.
          </p>
        </div>
      ) : null}

      <form onSubmit={accept} className="mt-5 space-y-3.5" noValidate>
        {preview.needsAccount && !session ? (
          <>
            <Field label="Your name" htmlFor="name" error={errors.name}>
              <Input
                id="name"
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                autoComplete="name"
                invalid={Boolean(errors.name)}
                placeholder="Your full name"
              />
            </Field>

            <Field label="Choose a password" htmlFor="password" error={errors.password} hint="At least 8 characters, with a letter and a number.">
              <Input
                id="password"
                type="password"
                value={form.password}
                onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                autoComplete="new-password"
                invalid={Boolean(errors.password)}
              />
            </Field>
          </>
        ) : null}

        {errors.form ? (
          <p className="rounded-[8px] border border-danger/25 bg-danger-soft px-3 py-2 text-[12.5px] leading-5 text-danger" role="alert">
            {errors.form}
          </p>
        ) : null}

        {signedInAsSomeoneElse ? null : (
          <Button type="submit" className="w-full" size="lg" loading={busy}>
            {preview.needsAccount && !session ? 'Create account and join' : 'Join workspace'}
            <ArrowRight className="size-3.5" aria-hidden />
          </Button>
        )}
      </form>

      {!preview.needsAccount && !session ? (
        <p className="mt-4 text-[12.5px] text-muted-foreground">
          You already have an account for this email.{' '}
          <Link href="/login" className="font-medium text-accent hover:underline">
            Sign in
          </Link>{' '}
          first, then open the link again.
        </p>
      ) : null}

      {signedInAsSomeoneElse ? (
        <Link href="/login" className="mt-4 inline-block text-[13px] font-medium text-accent hover:underline">
          Sign in with the right account
        </Link>
      ) : null}
    </motion.div>
  );
}
