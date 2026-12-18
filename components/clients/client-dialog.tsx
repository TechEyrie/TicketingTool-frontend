'use client';

import * as React from 'react';

import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Textarea } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useCreateClient, useUpdateClient } from '@/lib/queries';
import { ApiError } from '@/lib/api';
import type { Client } from '@/lib/types';

/** Add or edit a client. The same form, so the fields never drift apart. */
export function ClientDialog({
  open,
  onClose,
  client,
}: {
  open: boolean;
  onClose: () => void;
  client?: Client | null;
}) {
  const toast = useToast();
  const create = useCreateClient();
  const update = useUpdateClient(client?.id ?? '');
  const editing = Boolean(client);

  const [form, setForm] = React.useState({
    name: '',
    contactName: '',
    contactEmail: '',
    phone: '',
    website: '',
    notes: '',
  });
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setError(null);
    setForm({
      name: client?.name ?? '',
      contactName: client?.contactName ?? '',
      contactEmail: client?.contactEmail ?? '',
      phone: client?.phone ?? '',
      website: client?.website ?? '',
      notes: client?.notes ?? '',
    });
  }, [open, client]);

  function change(key: keyof typeof form) {
    return (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((current) => ({ ...current, [key]: event.target.value }));
  }

  async function submit(event?: React.FormEvent) {
    event?.preventDefault();
    if (!form.name.trim()) {
      setError('A client needs a name.');
      return;
    }

    const body = {
      name: form.name.trim(),
      contactName: form.contactName.trim() || undefined,
      contactEmail: form.contactEmail.trim() || undefined,
      phone: form.phone.trim() || undefined,
      website: form.website.trim() || undefined,
      notes: form.notes.trim() || undefined,
    };

    try {
      if (editing) {
        await update.mutateAsync(body);
        toast.success('Client updated.');
      } else {
        await create.mutateAsync(body);
        toast.success(`${body.name} added.`);
      }
      onClose();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'We could not save it. Try again.');
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editing ? `Edit ${client?.name}` : 'New client'}
      description="A client is a company you do work for. Their people can get portal logins later."
      size="md"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" loading={create.isPending || update.isPending} onClick={() => void submit()}>
            {editing ? 'Save changes' : 'Add client'}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-3.5" noValidate>
        <Field label="Company name" htmlFor="client-name" error={error}>
          <Input
            id="client-name"
            value={form.name}
            onChange={change('name')}
            invalid={Boolean(error)}
            placeholder="Northwind Coffee"
            autoFocus
          />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Contact person" htmlFor="client-contact">
            <Input
              id="client-contact"
              value={form.contactName}
              onChange={change('contactName')}
              placeholder="Lena Fischer"
            />
          </Field>
          <Field label="Contact email" htmlFor="client-email" hint="Used when you invite them to the portal.">
            <Input
              id="client-email"
              type="email"
              value={form.contactEmail}
              onChange={change('contactEmail')}
              placeholder="lena@northwind.example"
            />
          </Field>
          <Field label="Phone" htmlFor="client-phone">
            <Input id="client-phone" value={form.phone} onChange={change('phone')} placeholder="+49 …" />
          </Field>
          <Field label="Website" htmlFor="client-website">
            <Input
              id="client-website"
              value={form.website}
              onChange={change('website')}
              placeholder="northwind.example"
            />
          </Field>
        </div>

        <Field label="Notes" htmlFor="client-notes" hint="Only your team sees this.">
          <Textarea
            id="client-notes"
            value={form.notes}
            onChange={change('notes')}
            className="min-h-20"
            placeholder="How they work, what they care about, who decides."
          />
        </Field>
      </form>
    </Dialog>
  );
}
