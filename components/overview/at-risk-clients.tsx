'use client';

import { HeartPulse } from 'lucide-react';
import Link from 'next/link';

import { useClientHealth } from '@/lib/queries';
import { cn } from '@/lib/utils';

/** Clients whose health score is low, with the main reason and a suggested next step. */
export function AtRiskClients() {
  const { data } = useClientHealth();
  const clients = data?.clients ?? [];
  const risky = clients.filter((row) => row.level !== 'healthy').slice(0, 5);
  if (risky.length === 0) return null;

  return (
    <section className="overflow-hidden rounded-[var(--radius)] border border-border bg-surface shadow-soft">
      <header className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <h2 className="flex items-center gap-2 text-[13.5px] font-semibold">
          <HeartPulse className="size-3.5 text-warning" aria-hidden />
          Client health
        </h2>
        <Link href="/clients" className="text-[12px] text-accent hover:underline">
          All clients
        </Link>
      </header>
      <ul className="divide-y divide-border/70">
        {risky.map((row) => (
          <li key={row.clientId}>
            <Link
              href={`/clients/${row.clientId}`}
              className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-muted/60"
            >
              <span
                className={cn(
                  'tabular flex size-9 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold',
                  row.level === 'at_risk'
                    ? 'bg-danger-soft text-danger'
                    : 'bg-warning-soft text-warning',
                )}
                title={`Health score ${row.score} of 100`}
              >
                {row.score}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium">{row.name}</span>
                <span className="block truncate text-[11.5px] text-muted-foreground">
                  {row.reasons[row.reasons.length - 1] ?? row.nextStep}
                </span>
              </span>
              <span
                className={cn(
                  'shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-medium',
                  row.level === 'at_risk'
                    ? 'bg-danger-soft text-danger'
                    : 'bg-warning-soft text-warning',
                )}
              >
                {row.level === 'at_risk' ? 'At risk' : 'Watch'}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
