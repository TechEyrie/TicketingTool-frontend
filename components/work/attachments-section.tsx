'use client';

import { ImagePlus, Loader2, X } from 'lucide-react';
import * as React from 'react';

import { useSession } from '@/components/session-provider';
import { useToast } from '@/components/ui/toast';
import { addAttachmentAndUpload } from '@/lib/upload';
import type { Attachment } from '@/lib/types';
import { ApiError, apiFetch } from '@/lib/api';
import { useQueryClient } from '@tanstack/react-query';

/** Images only. The browser talks to ImageKit; our server only signs and records. */
export function AttachmentsSection({
  itemId,
  attachments,
  canDelete = true,
}: {
  itemId: string;
  attachments: Attachment[];
  canDelete?: boolean;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const toast = useToast();
  const queryClient = useQueryClient();
  const { session, isClient } = useSession();
  // The server says if ImageKit is set up. Hide the button when it is off, so nobody hits a wall.
  const canUpload = session?.uploadsReady !== false;
  // Client accounts upload into their own portal folder.
  const folder = isClient ? 'portal' : 'attachments';

  async function onFiles(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;

    setBusy(true);
    setError(null);
    try {
      await addAttachmentAndUpload(itemId, file, folder);
      await queryClient.invalidateQueries({ queryKey: ['item'] });
      toast.success('Image added.');
    } catch (caught) {
      const message =
        caught instanceof ApiError ? caught.message : 'The upload did not finish. Try again.';
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function remove(id: string) {
    try {
      await apiFetch(`/api/attachments/${id}`, { method: 'DELETE' });
      await queryClient.invalidateQueries({ queryKey: ['item'] });
      toast.success('Image removed.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not remove it.');
    }
  }

  return (
    <section className="rounded-[var(--radius)] border border-border bg-surface shadow-soft">
      <header className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <h2 className="text-[13px] font-semibold">Files</h2>
        {canUpload ? (
          <>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              className="flex items-center gap-1.5 text-[12px] font-medium text-accent hover:underline disabled:opacity-50"
            >
              {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <ImagePlus className="size-3.5" aria-hidden />}
              Add image
            </button>
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
              className="hidden"
              onChange={(event) => void onFiles(event.target.files)}
            />
          </>
        ) : (
          <span className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
            <ImagePlus className="size-3.5" aria-hidden />
            Image uploads are off
          </span>
        )}
      </header>

      <div className="p-3">
        {error ? <p className="mb-2 text-[12px] text-danger">{error}</p> : null}

        {attachments.length === 0 ? (
          <p className="px-1 py-4 text-center text-[12.5px] leading-5 text-muted-foreground">
            No images yet. Screenshots and mockups help more than words.
          </p>
        ) : (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {attachments.map((attachment) => (
              <li key={attachment.id} className="group relative">
                <a
                  href={attachment.url}
                  target="_blank"
                  rel="noreferrer"
                  className="block aspect-square overflow-hidden rounded-[8px] border border-border bg-surface-muted"
                  title={attachment.name}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={attachment.thumbnailUrl ?? attachment.url}
                    alt={attachment.name}
                    className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    loading="lazy"
                  />
                </a>
                {canDelete ? (
                  <button
                    type="button"
                    onClick={() => void remove(attachment.id)}
                    className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white opacity-0 transition-opacity hover:bg-black/80 focus-visible:opacity-100 group-hover:opacity-100"
                    aria-label={`Remove ${attachment.name}`}
                  >
                    <X className="size-3" />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
