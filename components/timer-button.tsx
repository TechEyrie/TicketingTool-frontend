'use client';

import { useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Square, Timer } from 'lucide-react';
import * as React from 'react';

import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { apiFetch, ApiError } from '@/lib/api';
import { formatMinutes } from '@/lib/format';
import { enqueueOffline } from '@/lib/offline';
import { invalidateWork, useItems } from '@/lib/queries';
import {
  discardTimer,
  timerClock,
  timerMinutes,
  useRunningTimer,
  useStartTimer,
  useStopTimer,
} from '@/lib/timer';

/**
 * The top-bar timer. Running state lives on the server: one timer per person per
 * workspace. Stop logs the time and the toast offers Undo; an idle timer asks
 * whether to keep, trim or discard the time.
 */
export function TimerButton() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const timer = useRunningTimer();
  const start = useStartTimer();
  const stop = useStopTimer();
  const [open, setOpen] = React.useState(false);
  const [idleOpen, setIdleOpen] = React.useState(false);
  const [trimValue, setTrimValue] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [now, setNow] = React.useState(() => Date.now());
  const ref = React.useRef<HTMLDivElement>(null);

  const { data: myTasks } = useItems(
    { type: 'task', assigneeId: 'me', status: ['backlog', 'todo', 'in_progress', 'review'], sort: 'due' },
    { enabled: open && !timer },
  );

  React.useEffect(() => {
    if (!timer) return;
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [timer]);

  React.useEffect(() => {
    if (!open && !idleOpen) return;
    function onDown(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
        setIdleOpen(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        setIdleOpen(false);
      }
    }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, idleOpen]);

  function showUndo(entryId: string, minutes: number, reference: string) {
    toast.success(`Logged ${formatMinutes(minutes)} on ${reference}.`, {
      label: 'Undo',
      onClick: () => {
        void apiFetch(`/api/time/${entryId}`, { method: 'DELETE' })
          .then(() => invalidateWork(queryClient))
          .catch((caught: unknown) =>
            toast.error(caught instanceof ApiError ? caught.message : 'We could not undo that.'),
          );
      },
    });
  }

  async function stopAndLog(options: { minutes?: number } = {}) {
    if (!timer || busy) return;
    setBusy(true);
    try {
      const entry = await stop({ note: 'Timer', ...(options.minutes ? { minutes: options.minutes } : {}) });
      setIdleOpen(false);
      showUndo(entry.id, entry.minutes, timer.reference);
    } catch (caught) {
      if (caught instanceof ApiError && caught.isOffline) {
        try {
          await enqueueOffline({ kind: 'timer-stop', body: { note: 'Timer' } });
          toast.info('You are offline. The timer stop is saved and will sync when you reconnect.');
          setIdleOpen(false);
        } catch {
          toast.error('Could not save the timer stop on this device.');
        }
      } else {
        toast.error(caught instanceof ApiError ? caught.message : 'We could not log that time. Try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function throwAway() {
    if (busy) return;
    setBusy(true);
    try {
      await discardTimer();
      await queryClient.invalidateQueries({ queryKey: ['timer'] });
      setIdleOpen(false);
      toast.info('Timer discarded. No time was logged.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'We could not discard the timer.');
    } finally {
      setBusy(false);
    }
  }

  function onTimerClick() {
    if (!timer) return;
    if (timer.idle && !idleOpen) {
      setTrimValue(String(Math.min(1440, timerMinutes(timer.startedAt, now))));
      setIdleOpen(true);
      return;
    }
    void stopAndLog();
  }

  return (
    <div className="relative" ref={ref}>
      {timer ? (
        <button
          type="button"
          onClick={onTimerClick}
          disabled={busy}
          title={`Timer on ${timer.reference} — click to stop and log the time`}
          aria-label={`Stop the timer on ${timer.reference} and log the time`}
          className="tabular flex h-8 items-center gap-1.5 rounded-[8px] border border-accent/40 bg-accent-soft px-2 text-[12px] font-medium text-accent transition-colors hover:border-accent/60 disabled:opacity-60"
        >
          <Square className="size-3 fill-current" aria-hidden />
          {timerClock(timer.startedAt, now)}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-label="Timer"
          aria-haspopup="menu"
          aria-expanded={open}
          title="Timer: start it on a task, then stop it here to log the time"
          className="flex size-8 items-center justify-center rounded-[8px] text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
        >
          <Timer className="size-4" />
        </button>
      )}

      <AnimatePresence>
        {open && !timer ? (
          <motion.div
            role="menu"
            className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-[10px] border border-border bg-surface shadow-pop"
            initial={{ opacity: 0, y: -4, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.99 }}
            transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="border-b border-border px-3 py-2 text-[12px] font-medium">Start a timer</p>
            <div className="max-h-64 overflow-y-auto">
              {(myTasks?.items ?? []).length === 0 ? (
                <p className="px-3 py-4 text-[12px] leading-5 text-muted-foreground">
                  Nothing open is assigned to you. Open a task and start the timer from its Time section.
                </p>
              ) : (
                <ul>
                  {(myTasks?.items ?? []).map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          void start(item.id)
                            .then(() => {
                              setOpen(false);
                              toast.info(`Timer started on ${item.reference}.`);
                            })
                            .catch((caught: unknown) =>
                              toast.error(
                                caught instanceof ApiError ? caught.message : 'We could not start the timer.',
                              ),
                            );
                        }}
                        className="flex w-full items-center gap-2 border-b border-border/70 px-3 py-2 text-left transition-colors last:border-0 hover:bg-surface-muted"
                      >
                        <span className="shrink-0 font-mono text-[10.5px] text-muted-foreground">{item.reference}</span>
                        <span className="truncate text-[12.5px] text-foreground-soft">{item.title}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {timer && idleOpen ? (
          <motion.div
            role="dialog"
            aria-label="Timer idle"
            className="absolute right-0 top-full z-50 mt-2 w-80 rounded-[10px] border border-warning/40 bg-surface p-3 shadow-pop"
            initial={{ opacity: 0, y: -4, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.99 }}
            transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="text-[12.5px] font-medium">This timer has been running for a while</p>
            <p className="mt-1 text-[12px] leading-5 text-muted-foreground">
              {timer.reference} · started {Math.round((now - timer.startedAt) / 60_000)} min ago. Keep the full
              time, trim it to what you really worked, or discard it.
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <Button size="sm" loading={busy} onClick={() => void stopAndLog()}>
                Keep full time
              </Button>
              <div className="flex items-center gap-1">
                <Input
                  value={trimValue}
                  onChange={(event) => setTrimValue(event.target.value)}
                  inputMode="numeric"
                  aria-label="Minutes to log"
                  className="h-8 w-16"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    const minutes = Math.round(Number(trimValue));
                    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 1440) {
                      toast.error('Enter minutes between 1 and 1440.');
                      return;
                    }
                    void stopAndLog({ minutes });
                  }}
                >
                  Trim &amp; save
                </Button>
              </div>
              <button
                type="button"
                onClick={() => void throwAway()}
                className="text-[12px] text-muted-foreground hover:text-danger"
              >
                Discard
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
