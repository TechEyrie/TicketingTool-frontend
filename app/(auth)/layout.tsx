import Link from 'next/link';

import { Brand } from '@/components/brand';
import { ThemeToggle } from '@/components/theme-toggle';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-border bg-surface p-10 lg:flex">
        <div className="grid-lines pointer-events-none absolute inset-0 opacity-60" aria-hidden />
        <div className="relative">
          <Brand />
        </div>

        <div className="relative max-w-sm">
          <h2 className="text-[22px] font-semibold leading-8 tracking-[-0.025em]">
            All the work, in one quiet place.
          </h2>
          <p className="mt-3 text-[13.5px] leading-6 text-muted-foreground">
            Clients, projects, deliverables, tasks and tickets. Your team sees everything. Your
            clients see only their own work, in a portal with your name on it.
          </p>
          <ul className="mt-6 space-y-2.5">
            {[
              'Projects with deliverables, not just a list of tasks',
              'Tickets that keep the conversation with the request',
              'A client portal with real logins',
            ].map((line) => (
              <li key={line} className="flex items-start gap-2.5 text-[13px] text-foreground-soft">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
                {line}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-[11.5px] text-muted-foreground">
          Saqrih · work system for small studios and their clients
        </p>
      </aside>

      <div className="flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 lg:justify-end">
          <span className="lg:hidden">
            <Brand />
          </span>
          <ThemeToggle />
        </div>
        <main className="flex flex-1 items-center justify-center px-5 pb-10">
          <div className="w-full max-w-[380px]">{children}</div>
        </main>
        <p className="px-5 pb-6 text-center text-[11.5px] text-muted-foreground lg:text-left">
          <Link href="/overview" className="hover:text-foreground">
            Saqrih
          </Link>{' '}
          {new Date().getFullYear()}
        </p>
      </div>
    </div>
  );
}
