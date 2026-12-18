'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as React from 'react';

import { useSession } from '@/components/session-provider';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';
import type { Session } from '@/lib/types';

export default function LoginPage() {
  const router = useRouter();
  const reduced = useReducedMotion();
  const toast = useToast();
  const { refresh, session, loading, workspace } = useSession();

  const [mode, setMode] = React.useState<'login' | 'forgot'>('login');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [errors, setErrors] = React.useState<{ email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = React.useState(false);
  const [resetSent, setResetSent] = React.useState(false);

  // The session cookie belongs to the API host, so the server cannot tell here
  // if the person is signed in. Once the session loads, leave the sign-in page.
  React.useEffect(() => {
    if (loading || !session) return;
    const active = session.workspaces.find((entry) => entry.id === workspace?.id) ?? session.workspaces[0];
    router.replace(active?.isClientPortal ? '/portal' : '/overview');
  }, [loading, session, workspace, router]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const nextErrors: typeof errors = {};
    if (!email.trim()) nextErrors.email = 'Type your email address.';
    if (!password) nextErrors.password = 'Type your password.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setBusy(true);
    try {
      const next = await apiFetch<Session>('/api/auth/login', {
        method: 'POST',
        body: { email: email.trim(), password },
        noWorkspace: true,
      });
      await refresh();
      toast.success(`Welcome back, ${next.user.name.split(' ')[0]}.`);
      const first = next.workspaces[0];
      router.replace(first?.isClientPortal ? '/portal' : '/overview');
    } catch (caught) {
      if (caught instanceof ApiError) {
        const field = caught.field;
        if (field === 'email' || field === 'password') setErrors({ [field]: caught.message });
        else setErrors({ form: caught.message });
      } else {
        setErrors({ form: 'Something went wrong. Try again.' });
      }
    } finally {
      setBusy(false);
    }
  }

  async function requestReset(event: React.FormEvent) {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setErrors({ email: 'Type the email your account uses.' });
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await apiFetch('/api/auth/password-requests', {
        method: 'POST',
        noWorkspace: true,
        body: { email: email.trim() },
      });
      setResetSent(true);
    } catch (caught) {
      setErrors({ form: caught instanceof ApiError ? caught.message : 'We could not send the request. Try again.' });
    } finally {
      setBusy(false);
    }
  }

  if (mode === 'forgot') {
    return (
      <motion.div
        initial={reduced ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      >
        <h1 className="text-[19px] font-semibold tracking-[-0.02em]">Forgot your password?</h1>
        <p className="mt-1 text-[13px] leading-5 text-muted-foreground">
          No email is sent here. Type your email and a request goes to the owners and admins of your
          workspace. They can make a reset link for you and pass it on.
        </p>

        {resetSent ? (
          <div className="mt-6 space-y-4">
            <div className="flex items-start gap-2.5 rounded-[10px] border border-success/25 bg-success-soft px-3 py-2.5">
              <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
              <p className="text-[12.5px] leading-5 text-foreground-soft">
                Request sent. An admin in your workspace will see it under People and can make a
                reset link for <span className="font-medium">{email.trim()}</span>.
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={() => {
                setResetSent(false);
                setMode('login');
              }}
            >
              <ArrowLeft className="size-3.5" aria-hidden />
              Back to sign in
            </Button>
          </div>
        ) : (
          <form onSubmit={requestReset} className="mt-6 space-y-4" noValidate>
            <Field label="Email" htmlFor="forgot-email" error={errors.email}>
              <Input
                id="forgot-email"
                type="email"
                autoComplete="email"
                value={email}
                invalid={Boolean(errors.email)}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@company.com"
              />
            </Field>

            {errors.form ? (
              <p className="rounded-[8px] border border-danger/25 bg-danger-soft px-3 py-2 text-[12.5px] text-danger" role="alert">
                {errors.form}
              </p>
            ) : null}

            <Button type="submit" className="w-full" loading={busy} size="lg">
              Send request
              <ArrowRight className="size-3.5" aria-hidden />
            </Button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrors({});
              }}
              className="flex w-full items-center justify-center gap-1.5 text-[12.5px] text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-3" aria-hidden />
              Back to sign in
            </button>
          </form>
        )}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <h1 className="text-[19px] font-semibold tracking-[-0.02em]">Sign in</h1>
      <p className="mt-1 text-[13px] text-muted-foreground">
        Use the email your workspace knows you by.
      </p>

      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            invalid={Boolean(errors.email)}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@company.com"
          />
        </Field>

        <Field label="Password" htmlFor="password" error={errors.password}>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            invalid={Boolean(errors.password)}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Your password"
          />
        </Field>

        <div className="-mt-1 flex justify-end">
          <button
            type="button"
            onClick={() => {
              setMode('forgot');
              setErrors({});
              setResetSent(false);
            }}
            className="text-[12px] text-muted-foreground transition-colors hover:text-accent"
          >
            Forgot password?
          </button>
        </div>

        {errors.form ? (
          <p className="rounded-[8px] border border-danger/25 bg-danger-soft px-3 py-2 text-[12.5px] text-danger" role="alert">
            {errors.form}
          </p>
        ) : null}

        <Button type="submit" className="w-full" loading={busy} size="lg">
          Sign in
          <ArrowRight className="size-3.5" aria-hidden />
        </Button>
      </form>

      <p className="mt-5 text-[12.5px] text-muted-foreground">
        New here?{' '}
        <Link href="/signup" className="font-medium text-accent hover:underline">
          Create an account
        </Link>
      </p>
      <p className="mt-2 text-[12.5px] text-muted-foreground">
        Got a request to join a team? Sign in with that email and accept it from the badge at the
        top.
      </p>
    </motion.div>
  );
}
