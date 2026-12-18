import type { LucideIcon } from 'lucide-react';
import * as React from 'react';

import { cn } from '@/lib/utils';

/**
 * Empty states always say what could happen next.
 * "No projects yet. Create one to start assigning work."
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-[var(--radius)] border border-dashed border-border-strong bg-surface/60 px-6 py-10 text-center',
        className,
      )}
    >
      {Icon ? (
        <span className="mb-3 flex size-9 items-center justify-center rounded-full border border-border bg-surface text-muted-foreground">
          <Icon className="size-4" aria-hidden />
        </span>
      ) : null}
      <p className="text-[13.5px] font-medium text-foreground">{title}</p>
      <p className="mt-1 max-w-sm text-[12.5px] leading-5 text-muted-foreground">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
