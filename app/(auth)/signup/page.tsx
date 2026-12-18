'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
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

type Errors = { name?: string; email?: string; password?: string; workspaceName?: string; form?: string };

export default function SignupPage() {
  const router = useRouter();
  const reduced = useReducedMotion();
  const toast = useToast();
  const { refresh, session, loading } = useSession();

  const [form, setForm] = React.useState({ name: '', email: '', password: '', workspaceName: '' });
  const [errors, setErrors] = React.useState<Errors>({});
  const [busy, setBusy] = React.useState(false);

  // The session cookie belongs to the API host, so the server cannot tell here
  // if the person is signed in. Once the session loads, leave the sign-up page.
  React.useEffect(() => {
    if (loading || !session) return;
    router.replace('/overview');
  }, [loading, session, router]);

  function update(key: keyof typeof form) {
    return (event: React.ChangeEvent<HTMLInputElement>) => {
      setForm((current) => ({ ...current, [key]: event.target.value }));
    };
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const next: Errors = {};
    if (!form.name.trim()) next.name = 'Type your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) {
      next.email = 'Type a valid email address.';
    }
    if (form.password.length < 8) next.password = 'Use at least 8 characters.';
    else if (!/[a-zA-Z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      next.password = 'Add at least one letter and one number.';
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      await apiFetch<Session>('/api/auth/signup', {
        method: 'POST',
        noWorkspace: true,
        body: {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          workspaceName: form.workspaceName.trim() || undefined,
        },
      });
      await refresh();
      toast.success('Your account is ready. Add a client to start.');
      router.replace('/overview');
    } catch (caught) {
      if (caught instanceof ApiError) {
        const field = caught.field;
        if (field && field in next) setErrors({ [field]: caught.message });
        else setErrors({ form: caught.message });
      } else {
        setErrors({ form: 'Something went wrong. Try again.' });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <h1 className="text-[19px] font-semibold tracking-[-0.02em]">Create your account</h1>
      <p className="mt-1 text-[13px] text-muted-foreground">
        You become the owner of your workspace. You can invite your team and your clients after this.
      </p>

      <form onSubmit={submit} className="mt-6 space-y-3.5" noValidate>
        <Field label="Your name" htmlFor="name" error={errors.name}>
          <Input
            id="name"
            value={form.name}
            onChange={update('name')}
            autoComplete="name"
            invalid={Boolean(errors.name)}
            placeholder="Amina Yusuf"
          />
        </Field>

        <Field label="Work email" htmlFor="email" error={errors.email}>
          <Input
            id="email"
            type="email"
            value={form.email}
            onChange={update('email')}
            autoComplete="email"
            invalid={Boolean(errors.email)}
            placeholder="you@company.com"
          />
        </Field>

        <Field label="Password" htmlFor="password" error={errors.password} hint="At least 8 characters, with a letter and a number.">
          <Input
            id="password"
            type="password"
            value={form.password}
            onChange={update('password')}
            autoComplete="new-password"
            invalid={Boolean(errors.password)}
            placeholder="Choose a password"
          />
        </Field>

        <Field
          label="Company or team name"
          htmlFor="workspaceName"
          hint="We set up a workspace for your team. Optional. You can rename it or add more later."
        >
          <Input
            id="workspaceName"
            value={form.workspaceName}
            onChange={update('workspaceName')}
            placeholder="Saqrih Studio"
          />
        </Field>

        {errors.form ? (
          <p className="rounded-[8px] border border-danger/25 bg-danger-soft px-3 py-2 text-[12.5px] text-danger" role="alert">
            {errors.form}
          </p>
        ) : null}

        <Button type="submit" className="w-full" loading={busy} size="lg">
          Create account
          <ArrowRight className="size-3.5" aria-hidden />
        </Button>
      </form>

      <p className="mt-5 text-[12.5px] text-muted-foreground">
        Already have an account?{' '}
        <Link href="/login" className="font-medium text-accent hover:underline">
          Sign in
        </Link>
      </p>
    </motion.div>
  );
}
