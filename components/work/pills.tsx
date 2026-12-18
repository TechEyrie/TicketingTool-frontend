import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  DELIVERABLE_STATUS_META,
  PRIORITY_META,
  PROJECT_STATUS_META,
  statusMeta,
} from '@/lib/format';
import type { Priority, SlaState } from '@/lib/types';

/** SLA badge for a ticket. Returns null when the item has no SLA. */
export function SlaPill({ sla, status, className }: { sla?: SlaState | null; status?: string; className?: string }) {
  if (!sla) return null;
  let label = 'SLA on track';
  let tone: 'neutral' | 'success' | 'warning' | 'danger' = 'neutral';
  if (sla.responseBreached || sla.resolveBreached || sla.metResolve === false) {
    label = 'SLA breached';
    tone = 'danger';
  } else if (status && ['done', 'resolved', 'closed'].includes(status)) {
    label = 'SLA met';
    tone = 'success';
  } else if (sla.pausedAt) {
    label = 'SLA paused';
    tone = 'neutral';
  } else {
    const soon = Date.now() + 30 * 60_000;
    const atRisk =
      (!sla.firstResponseAt && new Date(sla.responseDueAt).getTime() <= soon) ||
      (sla.metResolve == null && new Date(sla.resolveDueAt).getTime() <= soon);
    label = atRisk ? 'SLA at risk' : 'SLA on track';
    tone = atRisk ? 'warning' : 'neutral';
  }
  return (
    <Badge tone={tone} className={className}>
      {label}
    </Badge>
  );
}

export function StatusPill({ status, className }: { status: string; className?: string }) {
  const meta = statusMeta(status);
  return (
    <Badge tone={meta.tone} className={className}>
      {meta.label}
    </Badge>
  );
}

export function PriorityPill({
  priority,
  className,
  withLabel = true,
}: {
  priority: Priority;
  className?: string;
  withLabel?: boolean;
}) {
  const meta = PRIORITY_META[priority] ?? PRIORITY_META.normal;
  if (!withLabel) {
    return (
      <span
        className={cn(
          'inline-block size-1.5 rounded-full',
          priority === 'urgent' && 'bg-danger',
          priority === 'high' && 'bg-warning',
          priority === 'normal' && 'bg-info',
          priority === 'low' && 'bg-border-strong',
          className,
        )}
        title={`Priority: ${meta.label}`}
        aria-label={`Priority ${meta.label}`}
      />
    );
  }
  return (
    <Badge tone={meta.tone} className={className}>
      {meta.label}
    </Badge>
  );
}

export function ProjectStatusPill({ status }: { status: string }) {
  const meta = PROJECT_STATUS_META[status] ?? { label: status, tone: 'neutral' as const };
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function DeliverableStatusPill({ status }: { status: string }) {
  const meta = DELIVERABLE_STATUS_META[status] ?? { label: status, tone: 'neutral' as const };
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
