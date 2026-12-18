'use client';

import * as React from 'react';

import { cn } from '@/lib/utils';

/**
 * A short label on hover and on keyboard focus. No library: one span, CSS only.
 * The child keeps its own aria-label, so screen readers hear the same words.
 */
export function Tooltip({
  label,
  children,
  side = 'bottom',
  className,
}: {
  label: string;
  children: React.ReactNode;
  side?: 'top' | 'bottom';
  className?: string;
}) {
  return (
    <span className={cn('group/tt relative inline-flex', className)}>
      {children}
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute left-1/2 z-[95] w-max max-w-60 -translate-x-1/2 rounded-[6px] bg-foreground px-2 py-1 text-[11px] leading-4 text-background opacity-0 shadow-pop transition-opacity duration-150 group-hover/tt:opacity-100 group-focus-within/tt:opacity-100',
          side === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5',
        )}
      >
        {label}
      </span>
    </span>
  );
}
