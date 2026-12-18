'use client';

import { AlertTriangle, WifiOff } from 'lucide-react';
import Link from 'next/link';

import { useHealth } from '@/lib/use-health';

/**
 * A quiet banner, only when something is off.
 * When every key is set and the API answers, it renders nothing.
 */
export function SetupNotice() {
  const { data, isError, error } = useHealth();

  if (isError) {
    return (
      <div className="mb-5 flex items-start gap-2.5 rounded-[10px] border border-warning/30 bg-warning-soft px-3.5 py-2.5">
        <WifiOff className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
        <p className="text-[12.5px] leading-5 text-warning">
          {error instanceof Error
            ? error.message
            : 'We could not reach the API.'}{' '}
          Start it with <code className="font-mono text-[11.5px]">npm run dev</code> in the server
          folder, then refresh.
        </p>
      </div>
    );
  }

  if (!data) return null;

  const missing = Object.entries(data.missingEnv);
  const dbDown = data.database !== 'connected' && data.database !== 'not-configured';

  if (missing.length === 0 && !dbDown) return null;

  return (
    <div className="mb-5 flex items-start gap-2.5 rounded-[10px] border border-warning/30 bg-warning-soft px-3.5 py-2.5">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
      <div className="text-[12.5px] leading-5 text-warning">
        {dbDown ? <p>The database is not connected. Changes will fail until Atlas answers.</p> : null}
        {missing.length > 0 ? (
          <p>
            {missing.map(([feature, keys]) => `${feature}: ${keys.join(', ')}`).join(' · ')} — add
            these keys in <code className="font-mono text-[11.5px]">server/.env</code>. Everything
            else still works.{' '}
            <Link href="/settings" className="font-medium underline">
              See connections
            </Link>
            .
          </p>
        ) : null}
      </div>
    </div>
  );
}
