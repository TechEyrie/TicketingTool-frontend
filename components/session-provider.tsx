'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import * as React from 'react';

import {
  apiFetch,
  ApiError,
  currentWorkspaceId,
  readStoredWorkspace,
  setActiveWorkspace,
} from '@/lib/api';
import type { Session, SessionWorkspace } from '@/lib/types';

type SessionContextValue = {
  session: Session | null;
  workspace: SessionWorkspace | null;
  workspaces: SessionWorkspace[];
  loading: boolean;
  error: string | null;
  isClient: boolean;
  canManage: boolean;
  switchWorkspace: (id: string) => void;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = React.createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [session, setSession] = React.useState<Session | null>(null);
  const [workspaceId, setWorkspaceId] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  // Only the newest /me call may change the session. An older 401 must not
  // erase a session that a newer call (for example after sign in) just set.
  const requestId = React.useRef(0);

  const load = React.useCallback(async () => {
    const id = ++requestId.current;
    try {
      const next = await apiFetch<Session>('/api/auth/me', { noWorkspace: true });
      if (id !== requestId.current) return;
      setSession(next);
      setError(null);

      const stored = readStoredWorkspace();
      const choice =
        next.workspaces.find((entry) => entry.id === stored) ??
        next.workspaces.find((entry) => entry.id === next.activeWorkspaceId) ??
        next.workspaces[0] ??
        null;

      setActiveWorkspace(choice?.id ?? null);
      setWorkspaceId(choice?.id ?? null);
    } catch (caught) {
      if (id !== requestId.current) return;
      if (caught instanceof ApiError && caught.isAuth) {
        setSession(null);
        setError(null);
      } else {
        setError(
          caught instanceof Error
            ? caught.message
            : 'We could not load your account. Refresh the page to try again.',
        );
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const switchWorkspace = React.useCallback(
    (id: string) => {
      setActiveWorkspace(id);
      setWorkspaceId(id);
      void queryClient.invalidateQueries();
    },
    [queryClient],
  );

  const signOut = React.useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST', noWorkspace: true });
    } catch {
      // Even if the call fails, drop the local session so the person can leave.
    }
    setActiveWorkspace(null);
    setSession(null);
    queryClient.clear();
    router.push('/login');
  }, [queryClient, router]);

  const value = React.useMemo<SessionContextValue>(() => {
    const workspace = session?.workspaces.find((entry) => entry.id === workspaceId) ?? null;
    return {
      session,
      workspace,
      workspaces: session?.workspaces ?? [],
      loading,
      error,
      isClient: workspace?.role === 'client',
      canManage: workspace?.role === 'owner' || workspace?.role === 'admin',
      switchWorkspace,
      refresh: load,
      signOut,
    };
  }, [session, workspaceId, loading, error, switchWorkspace, load, signOut]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = React.useContext(SessionContext);
  if (!context) {
    throw new Error('useSession must be used inside SessionProvider.');
  }
  return context;
}

/** For pages that need the workspace id, and stop until it exists. */
export function useWorkspaceId(): string | null {
  const { workspace } = useSession();
  return workspace?.id ?? currentWorkspaceId();
}
