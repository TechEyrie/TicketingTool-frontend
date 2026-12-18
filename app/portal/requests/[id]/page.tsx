'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Clock, Star } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import * as React from 'react';

import { AttachmentsSection } from '@/components/work/attachments-section';
import { CommentsSection } from '@/components/work/comments-section';
import { PriorityPill, StatusPill } from '@/components/work/pills';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { useItem } from '@/lib/queries';
import { apiFetch, ApiError } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { Item } from '@/lib/types';
import { cn } from '@/lib/utils';

export default function PortalRequestPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';
  const { data, isLoading, isError } = useItem(id);
  const toast = useToast();
  const queryClient = useQueryClient();
  const [approving, setApproving] = React.useState(false);

  async function approve() {
    setApproving(true);
    try {
      await apiFetch(`/api/portal/items/${id}/approve`, { method: 'POST' });
      await queryClient.invalidateQueries({ queryKey: ['item'] });
      toast.success('Approved. The team has been told.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not save that approval.');
    } finally {
      setApproving(false);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-[var(--radius)] border border-border bg-surface p-6 text-center">
        <p className="text-[14px] font-semibold">We could not open this request</p>
        <p className="mt-1 text-[12.5px] text-muted-foreground">
          It may belong to another company, or it was removed.
        </p>
        <Link href="/portal/requests" className="mt-3 inline-block text-[13px] font-medium text-accent hover:underline">
          Back to your requests
        </Link>
      </div>
    );
  }

  const { item, comments, attachments, activity } = data;

  return (
    <div className="space-y-5">
      <Link
        href="/portal/requests"
        className="inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        Your requests
      </Link>

      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11.5px] text-muted-foreground">{item.reference}</span>
          <StatusPill status={item.status} />
          <PriorityPill priority={item.priority} />
          {item.approvedAt ? (
            <span className="flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-[10.5px] font-medium text-success">
              <Check className="size-3" aria-hidden />
              You approved this
            </span>
          ) : null}
        </div>
        <h1 className="text-[20px] font-semibold leading-7 tracking-[-0.02em]">{item.title}</h1>
        <p className="text-[12px] text-muted-foreground">
          Sent {formatDate(item.createdAt)}
          {item.project ? ` · ${item.project.name}` : ''}
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>What you asked for</CardTitle>
            </CardHeader>
            <CardContent>
              {item.description ? (
                <p className="whitespace-pre-wrap break-words text-[13px] leading-6 text-foreground-soft">
                  {item.description}
                </p>
              ) : (
                <p className="text-[12.5px] text-muted-foreground">No details were added.</p>
              )}
            </CardContent>
          </Card>

          <AttachmentsSection itemId={item.id} attachments={attachments} />

          <CommentsSection itemId={item.id} comments={comments} allowInternal={false} />
        </div>

        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Progress</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-[12.5px]">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Status</span>
                <StatusPill status={item.status} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Due</span>
                <span className="flex items-center gap-1">
                  <Clock className="size-3 text-muted-foreground" aria-hidden />
                  {item.dueDate ? formatDate(item.dueDate) : 'Not set'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Owner</span>
                <span>{item.assignee?.name ?? 'Not assigned yet'}</span>
              </div>
            </CardContent>
          </Card>

          {activity.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Updates</CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="space-y-2.5">
                  {activity.map((row) => (
                    <li key={row.id} className="flex gap-2 text-[11.5px] leading-5 text-muted-foreground">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-border-strong" aria-hidden />
                      <span>
                        {row.verb}
                        <span className="block text-[10.5px]">{formatDate(row.createdAt)}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          ) : null}

          {!item.approvedAt && ['resolved', 'closed', 'done'].includes(item.status) ? (
            <Button size="sm" className="w-full" loading={approving} onClick={() => void approve()}>
              <Check className="size-3.5" aria-hidden />
              Approve this work
            </Button>
          ) : null}

          {item.type === 'ticket' && ['resolved', 'closed'].includes(item.status) ? (
            <FeedbackCard item={item} />
          ) : null}
        </aside>
      </div>
    </div>
  );
}

function FeedbackCard({ item }: { item: Item }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [rating, setRating] = React.useState(item.feedback?.rating ?? 0);
  const [comment, setComment] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (rating < 1) {
      toast.error('Choose a rating from 1 to 5 stars first.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch(`/api/portal/items/${item.id}/feedback`, {
        method: 'POST',
        body: { rating, comment: comment.trim() || null },
      });
      await queryClient.invalidateQueries({ queryKey: ['item'] });
      toast.success('Thanks for the feedback.');
      setComment('');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not save your rating.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Rate this request</CardTitle>
      </CardHeader>
      <CardContent>
        {item.feedback ? (
          <div className="space-y-2 text-[12.5px]">
            <div className="flex items-center gap-1" aria-label={`Rated ${item.feedback.rating} of 5`}>
              {[1, 2, 3, 4, 5].map((value) => (
                <Star
                  key={value}
                  className={cn(
                    'size-4',
                    value <= item.feedback!.rating ? 'fill-warning text-warning' : 'text-border-strong',
                  )}
                  aria-hidden
                />
              ))}
            </div>
            <p className="text-muted-foreground">
              You rated {item.feedback.rating}/5 on {formatDate(item.feedback.at)}.
            </p>
            {item.feedback.comment ? (
              <p className="whitespace-pre-wrap text-foreground-soft">{item.feedback.comment}</p>
            ) : null}
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-2.5">
            <p className="text-[12px] text-muted-foreground">How did we do? Your rating helps the team.</p>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRating(value)}
                  className="rounded p-0.5"
                  aria-label={`${value} star${value === 1 ? '' : 's'}`}
                >
                  <Star
                    className={cn('size-5', value <= rating ? 'fill-warning text-warning' : 'text-border-strong')}
                    aria-hidden
                  />
                </button>
              ))}
            </div>
            <textarea
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="Anything you want to add? (optional)"
              className="w-full rounded-[8px] border border-border bg-surface px-2.5 py-2 text-[12.5px] outline-none focus:border-accent"
            />
            <Button type="submit" size="sm" className="w-full" loading={saving} disabled={rating < 1}>
              Send feedback
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
