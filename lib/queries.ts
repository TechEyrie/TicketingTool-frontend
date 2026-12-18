'use client';

import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import * as React from 'react';

import { apiFetch } from './api';
import { useSession } from '@/components/session-provider';
import type {
  AgentDefinition,
  AgentProposal,
  AnalyticsSummary,
  ApiKeyRow,
  Attachment,
  AutomationRule,
  AutomationRun,
  CalendarResponse,
  CapacityResponse,
  Client,
  ClientHealth,
  Comment,
  Deliverable,
  IntakeFormDefinition,
  Item,
  ItemDetail,
  JoinRequest,
  Member,
  Notification,
  PasswordResetRow,
  PendingInvite,
  Person,
  PortalOverview,
  Project,
  ReportSummary,
  TemplateDefinition,
  TimeEntry,
  TimesheetResponse,
  WorkspaceInfo,
  WorkspaceOverview,
} from './types';

/** Every key starts with the workspace, so a switch never shows stale data. */
export function useKeys() {
  const { workspace } = useSession();
  const id = workspace?.id ?? 'none';
  return {
    id,
    items: (filter?: Record<string, unknown>) => ['items', id, filter ?? {}] as const,
    item: (itemId: string) => ['item', id, itemId] as const,
    clients: ['clients', id] as const,
    client: (clientId: string) => ['client', id, clientId] as const,
    projects: ['projects', id] as const,
    project: (projectId: string) => ['project', id, projectId] as const,
    people: ['people', id] as const,
    members: ['members', id] as const,
    notifications: ['notifications', id] as const,
    overview: ['overview', id] as const,
    reports: (days: number) => ['reports', id, days] as const,
    workspace: ['workspace', id] as const,
    activity: ['activity', id] as const,
    keys: ['api-keys', id] as const,
    portal: ['portal', id] as const,
    portalProjects: ['portal-projects', id] as const,
    passwordResets: ['password-resets', id] as const,
  };
}

/** Clear work lists, detail pages and counts after an item changes. */
export function invalidateWork(queryClient: QueryClient) {
  return Promise.all(
    ['items', 'item', 'overview', 'reports'].map((key) =>
      queryClient.invalidateQueries({ queryKey: [key] }),
    ),
  );
}

export type ItemFilter = {
  type?: 'task' | 'ticket';
  status?: string[];
  priority?: string;
  assigneeId?: string;
  projectId?: string;
  clientId?: string;
  q?: string;
  sort?: string;
  unassigned?: boolean;
  overdue?: boolean;
  dueWithin?: number;
  sla?: string;
};

function itemQuery(filter?: ItemFilter) {
  return {
    type: filter?.type,
    status: filter?.status?.join(','),
    priority: filter?.priority,
    assigneeId: filter?.assigneeId,
    projectId: filter?.projectId,
    clientId: filter?.clientId,
    q: filter?.q,
    sort: filter?.sort,
    unassigned: filter?.unassigned ? 'true' : undefined,
    overdue: filter?.overdue ? 'true' : undefined,
    dueWithin: filter?.dueWithin,
    sla: filter?.sla,
  };
}

export function useItems(filter?: ItemFilter, options?: { enabled?: boolean }) {
  const { workspace } = useSession();
  const keys = useKeys();
  return useQuery({
    queryKey: keys.items(filter as Record<string, unknown> | undefined),
    enabled: Boolean(workspace) && (options?.enabled ?? true),
    queryFn: () =>
      apiFetch<{ items: Item[]; total: number; counts: Record<string, number> }>('/api/items', {
        query: itemQuery(filter),
      }),
  });
}

export function useItem(itemId: string) {
  const keys = useKeys();
  return useQuery({
    queryKey: keys.item(itemId),
    enabled: Boolean(itemId),
    queryFn: () => apiFetch<ItemDetail>(`/api/items/${itemId}`),
  });
}

export function useClients() {
  const keys = useKeys();
  return useQuery({
    queryKey: keys.clients,
    queryFn: () => apiFetch<{ clients: Client[] }>('/api/clients', { query: { archived: 'true' } }),
  });
}

export function useClient(clientId: string) {
  const keys = useKeys();
  return useQuery({
    queryKey: keys.client(clientId),
    enabled: Boolean(clientId),
    queryFn: () =>
      apiFetch<{
        client: Client;
        projects: Project[];
        counts: Record<string, number>;
        portalPeople: number;
        health?: ClientHealth | null;
      }>(`/api/clients/${clientId}`),
  });
}

export function useProjects() {
  const keys = useKeys();
  return useQuery({
    queryKey: keys.projects,
    queryFn: () => apiFetch<{ projects: Project[] }>('/api/projects'),
  });
}

export function useProject(projectId: string) {
  const keys = useKeys();
  return useQuery({
    queryKey: keys.project(projectId),
    enabled: Boolean(projectId),
    queryFn: () =>
      apiFetch<{
        project: Project;
        deliverables: Deliverable[];
        items: Item[];
        counts: Record<string, number>;
      }>(`/api/projects/${projectId}`),
  });
}

export function usePeople(options?: { enabled?: boolean }) {
  const keys = useKeys();
  return useQuery({
    queryKey: keys.people,
    queryFn: () => apiFetch<{ people: Person[] }>('/api/people'),
    enabled: options?.enabled ?? true,
  });
}

export function useMembers() {
  const keys = useKeys();
  return useQuery({
    queryKey: keys.members,
    queryFn: () => apiFetch<{ members: Member[]; invites: PendingInvite[] }>('/api/members'),
  });
}

export function useNotifications() {
  const keys = useKeys();
  return useQuery({
    queryKey: keys.notifications,
    refetchInterval: 45_000,
    queryFn: () => apiFetch<{ notifications: Notification[]; unread: number }>('/api/notifications'),
  });
}

/** Requests to join a workspace. No workspace header: the person is not in it yet. */
export function useJoinRequests() {
  const { session } = useSession();
  return useQuery({
    queryKey: ['join-requests', session?.user.id ?? 'none'],
    enabled: Boolean(session),
    refetchInterval: 45_000,
    queryFn: () =>
      apiFetch<{ requests: JoinRequest[] }>('/api/auth/requests', { noWorkspace: true }),
  });
}

/** Password reset requests waiting for an owner or admin. */
export function usePasswordResetRequests() {
  const keys = useKeys();
  return useQuery({
    queryKey: keys.passwordResets,
    queryFn: () =>
      apiFetch<{ requests: PasswordResetRow[] }>('/api/password-resets'),
  });
}

export function useWorkspaceOverview() {
  const keys = useKeys();
  return useQuery({
    queryKey: keys.overview,
    queryFn: () => apiFetch<WorkspaceOverview>('/api/workspaces/current/overview'),
  });
}

export function useWorkspaceInfo() {
  const keys = useKeys();
  return useQuery({
    queryKey: keys.workspace,
    queryFn: () => apiFetch<{ workspace: WorkspaceInfo }>('/api/workspaces/current'),
  });
}

export function useReport(days = 30) {
  const keys = useKeys();
  return useQuery({
    queryKey: keys.reports(days),
    queryFn: () => apiFetch<ReportSummary>('/api/reports/summary', { query: { days } }),
  });
}

export function useActivity(limit = 20) {
  const keys = useKeys();
  return useQuery({
    queryKey: [...keys.activity, limit] as const,
    queryFn: () =>
      apiFetch<{ activity: Array<{ id: string; actorName: string; verb: string; entityLabel: string; createdAt: string }> }>(
        '/api/activity',
        { query: { limit } },
      ),
  });
}

export function useApiKeys() {
  const keys = useKeys();
  return useQuery({
    queryKey: keys.keys,
    queryFn: () => apiFetch<{ keys: ApiKeyRow[] }>('/api/keys'),
  });
}

export function usePortalOverview() {
  const keys = useKeys();
  return useQuery({
    queryKey: keys.portal,
    queryFn: () => apiFetch<PortalOverview>('/api/portal/overview'),
  });
}

export function usePortalProjects() {
  const keys = useKeys();
  return useQuery({
    queryKey: keys.portalProjects,
    queryFn: () => apiFetch<{ projects: Array<Project & { deliverables: Deliverable[] }> }>('/api/portal/projects'),
  });
}

/** One place to clear what a mutation touched. */
export function useRefresh() {
  const queryClient = useQueryClient();
  const keys = useKeys();
  return React.useCallback(
    (...scopes: Array<'items' | 'clients' | 'projects' | 'members' | 'overview' | 'reports' | 'notifications' | 'keys' | 'portal'>) => {
      for (const scope of scopes) {
        void queryClient.invalidateQueries({ queryKey: [scope] });
      }
      void queryClient.invalidateQueries({ queryKey: keys.workspace });
    },
    [queryClient, keys.workspace],
  );
}

/* ------------------------------------------------------------------ */
/* Mutations                                                           */
/* ------------------------------------------------------------------ */

export function useCreateClient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) =>
      apiFetch<{ client: Client }>('/api/clients', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['clients'] }),
  });
}

export function useUpdateClient(clientId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) =>
      apiFetch<{ client: Client }>(`/api/clients/${clientId}`, { method: 'PATCH', body: input }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['clients'] });
      void queryClient.invalidateQueries({ queryKey: ['client'] });
    },
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) =>
      apiFetch<{ project: Project }>('/api/projects', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['projects'] }),
  });
}

export function useUpdateProject(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) =>
      apiFetch<{ project: Project }>(`/api/projects/${projectId}`, { method: 'PATCH', body: input }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['project'] });
    },
  });
}

export function useCreateItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) =>
      apiFetch<{ item: Item }>('/api/items', { method: 'POST', body: input }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['items'] });
      void queryClient.invalidateQueries({ queryKey: ['overview'] });
    },
  });
}

export function useUpdateItem(itemId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) =>
      apiFetch<{ item: Item }>(`/api/items/${itemId}`, { method: 'PATCH', body: input }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['items'] });
      void queryClient.invalidateQueries({ queryKey: ['item'] });
      void queryClient.invalidateQueries({ queryKey: ['overview'] });
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useDeleteItem(itemId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<void>(`/api/items/${itemId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['items'] }),
  });
}

export function useAddComment(itemId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { body: string; internal?: boolean }) =>
      apiFetch<{ comment: Comment }>(`/api/items/${itemId}/comments`, { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['item'] }),
  });
}

export function useDeleteComment(itemId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (commentId: string) => apiFetch<void>(`/api/comments/${commentId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['item'] }),
  });
}

export function useAddAttachment(itemId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { url: string; fileId?: string; thumbnailUrl?: string; name: string; mime?: string; size?: number }) =>
      apiFetch<{ attachment: Attachment }>(`/api/items/${itemId}/attachments`, {
        method: 'POST',
        body: input,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['item'] }),
  });
}

export function useLogTime(itemId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { minutes: number; note?: string; spentOn?: string; billable?: boolean }) =>
      apiFetch<{ entry: TimeEntry }>(`/api/items/${itemId}/time`, { method: 'POST', body: input }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['item'] });
      void queryClient.invalidateQueries({ queryKey: ['timer'] });
      void queryClient.invalidateQueries({ queryKey: ['timesheets'] });
    },
  });
}

export function useCreateDeliverable(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) =>
      apiFetch<{ deliverable: Deliverable }>(`/api/projects/${projectId}/deliverables`, {
        method: 'POST',
        body: input,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['project'] });
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
}

export function useUpdateDeliverable(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string } & Record<string, unknown>) =>
      apiFetch<{ deliverable: Deliverable }>(`/api/deliverables/${id}`, { method: 'PATCH', body: input }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['project'] });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Part 2 hooks                                                        */
/* ------------------------------------------------------------------ */

export function useTimesheets(week?: string) {
  const keys = useKeys();
  return useQuery({
    queryKey: ['timesheets', keys.id, week ?? 'current'] as const,
    queryFn: () => apiFetch<TimesheetResponse>('/api/timesheets', { query: { week } }),
  });
}

export function useTemplates() {
  const { workspace } = useSession();
  const keys = useKeys();
  return useQuery({
    queryKey: ['templates', keys.id] as const,
    enabled: Boolean(workspace),
    queryFn: () => apiFetch<{ templates: TemplateDefinition[] }>('/api/templates'),
  });
}

export function useAutomations() {
  const { workspace } = useSession();
  const keys = useKeys();
  return useQuery({
    queryKey: ['automations', keys.id] as const,
    enabled: Boolean(workspace),
    queryFn: () =>
    apiFetch<{ automations: AutomationRule[]; runs: AutomationRun[]; secret: string }>('/api/automations'),
  });
}

export function useIntakeForms() {
  const { canManage } = useSession();
  const keys = useKeys();
  return useQuery({
    queryKey: ['intake-forms', keys.id] as const,
    enabled: Boolean(canManage),
    queryFn: () => apiFetch<{ forms: IntakeFormDefinition[] }>('/api/intake-forms'),
  });
}

export function useAgents() {
  const { canManage } = useSession();
  const keys = useKeys();
  return useQuery({
    queryKey: ['agents', keys.id] as const,
    enabled: Boolean(canManage),
    queryFn: () => apiFetch<{ agents: AgentDefinition[] }>('/api/agents'),
  });
}

export function useProposals() {
  const keys = useKeys();
  return useQuery({
    queryKey: ['proposals', keys.id] as const,
    refetchInterval: 60_000,
    queryFn: () => apiFetch<{ proposals: AgentProposal[] }>('/api/agents/proposals'),
  });
}

export function useCalendar(from: string, to: string) {
  const keys = useKeys();
  return useQuery({
    queryKey: ['calendar', keys.id, from, to] as const,
    enabled: Boolean(from && to),
    queryFn: () => apiFetch<CalendarResponse>('/api/calendar', { query: { from, to } }),
  });
}

export function useCapacity(from: string, to: string) {
  const keys = useKeys();
  return useQuery({
    queryKey: ['capacity', keys.id, from, to] as const,
    enabled: Boolean(from && to),
    queryFn: () => apiFetch<CapacityResponse>('/api/capacity', { query: { from, to } }),
  });
}

export function useAnalytics(days = 30) {
  const keys = useKeys();
  return useQuery({
    queryKey: ['analytics', keys.id, days] as const,
    queryFn: () => apiFetch<AnalyticsSummary>('/api/analytics/summary', { query: { days } }),
  });
}

export function useClientHealth() {
  const keys = useKeys();
  return useQuery({
    queryKey: ['client-health', keys.id] as const,
    queryFn: () => apiFetch<{ clients: ClientHealth[] }>('/api/clients/health'),
  });
}
