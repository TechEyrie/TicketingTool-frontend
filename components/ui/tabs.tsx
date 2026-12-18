'use client';

import { motion } from 'framer-motion';
import * as React from 'react';

import { cn } from '@/lib/utils';

/** A small segmented control. The moving pill shows where you are. */
export function Tabs<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (next: T) => void;
  options: Array<{ value: T; label: string; count?: number }>;
  className?: string;
}) {
  const groupId = React.useId();

  return (
    <div
      role="tablist"
      aria-label="View"
      className={cn(
        'inline-flex items-center gap-0.5 rounded-[8px] border border-border bg-surface-muted p-0.5',
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'relative rounded-[6px] px-2.5 py-1 text-[12.5px] font-medium transition-colors',
              active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground-soft',
            )}
          >
            {active ? (
              <motion.span
                layoutId={`${groupId}-pill`}
                className="absolute inset-0 rounded-[6px] border border-border bg-surface shadow-soft"
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              />
            ) : null}
            <span className="relative flex items-center gap-1.5">
              {option.label}
              {typeof option.count === 'number' && option.count > 0 ? (
                <span className="tabular text-[11px] text-muted-foreground">{option.count}</span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
