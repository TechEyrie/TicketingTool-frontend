import type { Priority } from './types';

type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info';

export type StatusMeta = { label: string; tone: Tone };

const TASK_STATUS: Record<string, StatusMeta> = {
  backlog: { label: 'Backlog', tone: 'neutral' },
  todo: { label: 'To do', tone: 'info' },
  in_progress: { label: 'In progress', tone: 'accent' },
  review: { label: 'In review', tone: 'warning' },
  done: { label: 'Done', tone: 'success' },
};

const TICKET_STATUS: Record<string, StatusMeta> = {
  open: { label: 'Open', tone: 'info' },
  in_progress: { label: 'In progress', tone: 'accent' },
  waiting_client: { label: 'Waiting on client', tone: 'warning' },
  resolved: { label: 'Resolved', tone: 'success' },
  closed: { label: 'Closed', tone: 'neutral' },
};

export const TASK_STATUSES = ['backlog', 'todo', 'in_progress', 'review', 'done'] as const;
export const TICKET_STATUSES = ['open', 'in_progress', 'waiting_client', 'resolved', 'closed'] as const;

export function statusMeta(status: string): StatusMeta {
  return (
    TASK_STATUS[status] ??
    TICKET_STATUS[status] ?? { label: status.replace(/_/g, ' '), tone: 'neutral' }
  );
}

export const PRIORITY_META: Record<Priority, StatusMeta> = {
  low: { label: 'Low', tone: 'neutral' },
  normal: { label: 'Normal', tone: 'info' },
  high: { label: 'High', tone: 'warning' },
  urgent: { label: 'Urgent', tone: 'danger' },
};

export const PROJECT_STATUS_META: Record<string, StatusMeta> = {
  planning: { label: 'Planning', tone: 'neutral' },
  active: { label: 'Active', tone: 'accent' },
  paused: { label: 'Paused', tone: 'warning' },
  done: { label: 'Done', tone: 'success' },
};

export const DELIVERABLE_STATUS_META: Record<string, StatusMeta> = {
  planned: { label: 'Planned', tone: 'neutral' },
  in_progress: { label: 'In progress', tone: 'accent' },
  in_review: { label: 'In review', tone: 'warning' },
  done: { label: 'Done', tone: 'success' },
};

export const ROLE_META: Record<string, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
  client: 'Client',
};

/** 2026-01-14 -> 14 Jan 2026 */
export function formatDate(input?: string | Date | null): string {
  if (!input) return '';
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** 14 Jan, without the year when it is this year. */
export function formatShortDate(input?: string | Date | null): string {
  if (!input) return '';
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return '';
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

/** How a due date reads: "Due today", "2 days late", "Due in 3 days". */
export function dueLabel(input?: string | null): { text: string; tone: Tone } {
  if (!input) return { text: '', tone: 'neutral' };
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return { text: '', tone: 'neutral' };

  const startOfDay = (value: Date) =>
    new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const days = Math.round((startOfDay(date) - startOfDay(new Date())) / 86_400_000);

  if (days === 0) return { text: 'Due today', tone: 'warning' };
  if (days === 1) return { text: 'Due tomorrow', tone: 'warning' };
  if (days === -1) return { text: '1 day late', tone: 'danger' };
  if (days < 0) return { text: `${Math.abs(days)} days late`, tone: 'danger' };
  if (days <= 3) return { text: `Due in ${days} days`, tone: 'warning' };
  return { text: `Due ${formatShortDate(date)}`, tone: 'neutral' };
}

export function isOverdue(dueDate?: string | null, status?: string): boolean {
  if (!dueDate) return false;
  if (status && ['done', 'resolved', 'closed'].includes(status)) return false;
  return new Date(dueDate).getTime() < Date.now();
}

/** 95 -> "1 h 35 min" */
export function formatMinutes(minutes: number): string {
  if (minutes <= 0) return '0 min';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** 1234 -> "1,234" */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-GB').format(value);
}

/** "2026-01-14T09:00:00.000Z" -> "2026-01-14" for date inputs. */
export function toInputDate(input?: string | null): string {
  if (!input) return '';
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/** A stable, calm colour for an avatar, from the name. */
export function avatarTint(name: string): string {
  const palette = [
    'bg-[var(--accent-soft)] text-[var(--accent)]',
    'bg-[var(--info-soft)] text-[var(--info)]',
    'bg-[var(--success-soft)] text-[var(--success)]',
    'bg-[var(--warning-soft)] text-[var(--warning)]',
  ];
  let total = 0;
  for (const char of name) total += char.charCodeAt(0);
  return palette[total % palette.length] ?? palette[0]!;
}
