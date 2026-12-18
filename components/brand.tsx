import { cn } from '@/lib/utils';

/** The mark is a simple geometric bird wing, drawn with CSS so it scales cleanly. */
export function Brand({ className, withWordmark = true }: { className?: string; withWordmark?: boolean }) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <span
        className="flex size-7 items-center justify-center rounded-[8px] bg-accent text-accent-foreground"
        aria-hidden
      >
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 16 10 6l4 7 2-3 4 9" />
        </svg>
      </span>
      {withWordmark ? (
        <span className="text-[15px] font-semibold tracking-[-0.02em]">Saqrih</span>
      ) : null}
    </span>
  );
}
