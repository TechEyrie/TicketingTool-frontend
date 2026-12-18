'use client';

import { useQueryClient } from '@tanstack/react-query';
import * as React from 'react';

import { usePortalProjects } from '@/lib/queries';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Select, Textarea } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/lib/api';

/** A client asks for something. It lands in the team's ticket queue. */
export function NewRequestDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data } = usePortalProjects();

  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [projectId, setProjectId] = React.useState('');
  const [priority, setPriority] = React.useState('normal');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setTitle('');
    setDescription('');
    setProjectId('');
    setPriority('normal');
    setError(null);
  }, [open]);

  async function submit(event?: React.FormEvent) {
    event?.preventDefault();
    if (!title.trim()) {
      setError('Give your request a short title.');
      return;
    }

    setBusy(true);
    try {
      await apiFetch('/api/portal/tickets', {
        method: 'POST',
        body: {
          title: title.trim(),
          description: description.trim() || undefined,
          projectId: projectId || undefined,
          priority,
        },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['portal'] }),
        queryClient.invalidateQueries({ queryKey: ['items'] }),
      ]);
      toast.success('Sent. The team can see it now.');
      onClose();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'We could not send it. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Ask for something"
      description="Tell us what you need. You can follow the progress here."
      size="md"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" loading={busy} onClick={() => void submit()}>
            Send request
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-3.5" noValidate>
        <Field label="What do you need?" htmlFor="request-title" error={error}>
          <Input
            id="request-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            invalid={Boolean(error)}
            placeholder="Update our opening hours"
            autoFocus
          />
        </Field>

        <Field label="Details" htmlFor="request-body" hint="Add dates, links or anything that helps.">
          <Textarea
            id="request-body"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="min-h-24"
            placeholder="We close at 18:00 on Saturday now."
          />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Project" htmlFor="request-project">
            <Select
              id="request-project"
              value={projectId}
              onChange={(event) => setProjectId(event.target.value)}
            >
              <option value="">Not sure</option>
              {(data?.projects ?? []).map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="How urgent?" htmlFor="request-priority">
            <Select
              id="request-priority"
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
            >
              <option value="low">When you can</option>
              <option value="normal">Normal</option>
              <option value="high">Important</option>
              <option value="urgent">Urgent</option>
            </Select>
          </Field>
        </div>
      </form>
    </Dialog>
  );
}
