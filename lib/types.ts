export type HealthResponse = {
  ok: boolean;
  service: string;
  version: string;
  environment: 'development' | 'test' | 'production';
  uptimeSeconds: number;
  time: string;
  database: 'connected' | 'connecting' | 'disconnected' | 'not-configured';
  missingEnv: Record<string, string[]>;
  ready: {
    database: boolean;
    auth: boolean;
    uploads: boolean;
    assistant: boolean;
  };
};

export type Role = 'owner' | 'admin' | 'member' | 'client';

export type User = {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  jobTitle: string | null;
  createdAt?: string;
};

export type SessionWorkspace = {
  id: string;
  name: string;
  slug: string;
  brandName: string | null;
  logoUrl: string | null;
  role: Role;
  clientId: string | null;
  isClientPortal: boolean;
};

export type JoinRequest = {
  id: string;
  workspaceId: string;
  workspaceName: string;
  brandName: string | null;
  logoUrl: string | null;
  invitedByName: string;
  email: string;
  role: Role;
  clientName: string | null;
  expiresAt: string;
  createdAt: string;
};

export type PasswordResetRow = {
  id: string;
  email: string;
  name: string | null;
  createdAt: string;
};

export type Session = {
  user: User;
  workspaces: SessionWorkspace[];
  activeWorkspaceId: string | null;
  joinedWorkspaceId?: string;
  /** Only on POST /api/workspaces: the workspace that was just created. */
  createdWorkspaceId?: string;
  /** True when the server has the ImageKit keys. */
  uploadsReady?: boolean;
};

export type ItemType = 'task' | 'ticket';

export type Priority = 'low' | 'normal' | 'high' | 'urgent';

export type MiniRef = { id: string; name: string; avatarUrl?: string | null } | null;

export type ChecklistItem = { id: string; text: string; done: boolean };
export type RepeatRule = { every: number; unit: 'day' | 'week' | 'month'; nextAt: string; until?: string | null };
export type SlaState = {
  responseDueAt: string;
  resolveDueAt: string;
  firstResponseAt?: string | null;
  responseBreached?: boolean;
  resolveBreached?: boolean;
  pausedAt?: string | null;
  metResponse?: boolean | null;
  metResolve?: boolean | null;
};
export type ItemFeedback = { rating: number; comment?: string | null; at: string };
export type ItemVersion = {
  id: string;
  at: string;
  by: string;
  fields: string[];
  before: Record<string, unknown>;
  after: Record<string, unknown>;
};

export type Item = {
  id: string;
  type: ItemType;
  reference: string;
  title: string;
  description: string | null;
  status: string;
  priority: Priority;
  assigneeId: string | null;
  projectId: string | null;
  clientId: string | null;
  deliverableId: string | null;
  dueDate: string | null;
  closedAt: string | null;
  approvedAt: string | null;
  fromPortal: boolean;
  createdByName: string | null;
  tags: string[];
  origin?: string;
  estimateMinutes?: number | null;
  checklist?: ChecklistItem[];
  repeat?: RepeatRule | null;
  sla?: SlaState | null;
  feedback?: ItemFeedback | null;
  clientKey?: string | null;
  snoozeUntil?: string | null;
  versions?: ItemVersion[];
  lastActivityAt: string;
  createdAt: string;
  updatedAt: string;
  assignee: MiniRef;
  project: MiniRef;
  client: MiniRef;
};

export type Comment = {
  id: string;
  itemId: string;
  authorId: string | null;
  authorName: string;
  authorRole: 'staff' | 'client';
  body: string;
  internal: boolean;
  createdAt: string;
};

export type Attachment = {
  id: string;
  itemId: string | null;
  url: string;
  thumbnailUrl: string | null;
  name: string;
  mime: string | null;
  size: number | null;
  uploadedByName: string | null;
  createdAt: string;
};

export type TimeEntry = {
  id: string;
  itemId: string;
  userId: string;
  userName: string;
  minutes: number;
  note: string | null;
  spentOn: string;
  createdAt: string;
  source?: 'manual' | 'timer';
  billable?: boolean;
  status?: 'draft' | 'submitted' | 'approved' | 'rejected';
  startedAt?: string | null;
  endedAt?: string | null;
  approvedByName?: string | null;
  approvedAt?: string | null;
  rejectionNote?: string | null;
  item?: { id: string; reference: string; title: string; type: string } | null;
};

export type ActivityRow = {
  id: string;
  actorName: string;
  verb: string;
  entityType: string;
  entityId: string | null;
  entityLabel: string;
  createdAt: string;
};

export type ItemDetail = {
  item: Item;
  comments: Comment[];
  attachments: Attachment[];
  time: { entries: TimeEntry[]; minutes: number };
  activity: ActivityRow[];
  versions?: ItemVersion[];
};

export type ClientHealth = {
  clientId: string;
  name: string;
  score: number;
  level: 'healthy' | 'watch' | 'at_risk';
  reasons: string[];
  nextStep: string;
  metrics: {
    unansweredComments: number;
    oldWaiting: number;
    overdue: number;
    recentClosed: number;
    priorClosed: number;
    avgRating: number | null;
    daysSinceActivity: number | null;
    portalLastSeenAt: string | null;
  };
};

export type Client = {
  id: string;
  name: string;
  contactName: string | null;
  contactEmail: string | null;
  phone: string | null;
  website: string | null;
  notes: string | null;
  archivedAt: string | null;
  createdAt: string;
  projectCount?: number;
  openItems?: number;
  totalItems?: number;
  portalPeople?: number;
  health?: ClientHealth | null;
  guestLink?: { active: boolean; createdAt: string; expiresAt: string } | null;
};

export type Project = {
  id: string;
  name: string;
  summary: string | null;
  status: 'planning' | 'active' | 'paused' | 'done';
  clientId: string | null;
  leadId: string | null;
  startDate: string | null;
  dueDate: string | null;
  archivedAt: string | null;
  createdAt: string;
  client?: MiniRef;
  lead?: MiniRef;
  itemCount?: number;
  openCount?: number;
  deliverableCount?: number;
  deliverableDone?: number;
};

export type Deliverable = {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  status: 'planned' | 'in_progress' | 'in_review' | 'done';
  dueDate: string | null;
  position: number;
  createdAt: string;
};

export type Member = {
  id: string;
  role: Role;
  status: 'active' | 'suspended';
  title: string | null;
  clientId: string | null;
  clientName: string | null;
  joinedAt: string;
  user: User;
};

export type PendingInvite = {
  id: string;
  email: string;
  role: Role;
  clientId: string | null;
  expiresAt: string;
  createdAt: string;
};

export type Person = {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  jobTitle: string | null;
  role: Role;
};

export type Notification = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  href: string | null;
  readAt: string | null;
  createdAt: string;
  key?: string | null;
};

export type SlaPolicy = { firstResponseMins: number; resolveMins: number };
export type SlaSettings = { enabled: boolean; policies: Record<string, SlaPolicy> };
export type AutomationCondition = { field: string; value: string };
export type AutomationAction = {
  type: string;
  value?: string | number | null;
  when?: AutomationCondition[];
  delayMins?: number;
};
export type AutomationRun = {
  id: string;
  ruleId: string;
  ruleName: string;
  trigger: string;
  itemId: string | null;
  itemLabel: string;
  at: string;
  ok: boolean;
  steps: Array<{ type: string; ok: boolean; note?: string | null }>;
};
export type AutomationRule = {
  id: string;
  name: string;
  enabled: boolean;
  trigger: string;
  match?: 'all' | 'any';
  conditions: AutomationCondition[];
  actions: AutomationAction[];
};
export type TemplateDefinition = {
  id: string;
  name: string;
  kind: 'task' | 'ticket' | 'project';
  title?: string;
  description?: string | null;
  priority?: string;
  projectId?: string | null;
  assigneeId?: string | null;
  estimateMinutes?: number | null;
  tags?: string[];
  dueInDays?: number | null;
  checklist?: string[];
  summary?: string | null;
  deliverables?: Array<{ title: string; description?: string | null }>;
};
export type IntakeFormDefinition = {
  id: string;
  name: string;
  slug: string;
  title: string;
  intro?: string | null;
  projectIds: string[];
  defaultAssigneeId?: string | null;
  defaultPriority?: string;
  active: boolean;
};
export type AgentDefinition = {
  id: string;
  name: string;
  prompt: string;
  enabled: boolean;
  schedule: { freq: 'daily' | 'weekdays' | 'weekly'; time: string; dayOfWeek?: number };
  lastRunAt?: string | null;
  nextRunAt?: string | null;
  createdBy?: string | null;
};
export type AssistantAction = { tool: string; args: Record<string, unknown>; label?: string };
export type AgentProposal = {
  id: string;
  agentId: string;
  agentName: string;
  summary: string;
  actions: AssistantAction[];
  createdAt: string;
  status: 'pending' | 'approved' | 'dismissed';
  decidedBy?: string | null;
  decidedAt?: string | null;
  appliedAt?: string | null;
  undo?: unknown[] | null;
};

export type WorkspaceInfo = {
  id: string;
  name: string;
  slug: string;
  role: Role;
  settings: {
    brandName?: string | null;
    logoUrl?: string | null;
    supportEmail?: string | null;
    weekStartsOn?: number;
    assistant?: AssistantSettings | null;
    sla?: SlaSettings | null;
    automations?: AutomationRule[];
    agents?: AgentDefinition[];
    agentProposals?: AgentProposal[];
    templates?: TemplateDefinition[];
    intakeForms?: IntakeFormDefinition[];
    capacityHoursPerWeek?: number;
    defaultHourlyRate?: number;
    currency?: string;
    lastDigestAt?: string | null;
  };
  createdAt: string;
};

export type AssistantSettings = {
  enabled: boolean;
  monthlyLimit: number;
  monthKey: string | null;
  used: number;
};

/** `undo` carries the old values of an item update. The panel puts them back with a normal PATCH. */
export type AssistantChange = {
  label: string;
  href: string | null;
  undo?: ({ id: string } & Record<string, unknown>) | null;
};

export type AssistantReply = {
  reply: string;
  changes: AssistantChange[];
};

export type WorkspaceOverview = {
  tasks: { byStatus: Record<string, number>; open: number };
  tickets: { byStatus: Record<string, number>; open: number };
  projects: number;
  clients: number;
  people: number;
  dueSoon: number;
  overdue: number;
  unassigned: number;
};

export type ReportSummary = {
  rangeDays: number;
  totals: {
    completedInRange: number;
    createdInRange: number;
    openItems: number;
    people: number;
  };
  byStatus: Record<string, Record<string, number>>;
  byPriority: Record<string, number>;
  byClient: Array<{ clientId: string | null; name: string; open: number; total: number }>;
  workload: Array<{
    userId: string | null;
    name: string;
    avatarUrl: string | null;
    open: number;
    total: number;
    minutes: number;
  }>;
  /** The real total of overdue items. The list below stops at 10. */
  overdueCount: number;
  overdue: Array<{
    id: string;
    reference: string;
    title: string;
    type: ItemType;
    status: string;
    priority: Priority;
    dueDate: string | null;
    assigneeId: string | null;
    assigneeName: string | null;
  }>;
};

export type PortalOverview = {
  client: Client;
  brand: { name: string; logoUrl: string | null; supportEmail: string | null };
  projects: Project[];
  counts: {
    projects: number;
    openTickets: number;
    awaitingYou: number;
    deliverablesDone: number;
    deliverablesTotal: number;
  };
  recent: Item[];
};

export type ApiKeyRow = {
  id: string;
  name: string;
  prefix: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
};

export type TimesheetResponse = {
  weekStart: string;
  weekEnd: string;
  canApprove: boolean;
  mine: {
    entries: TimeEntry[];
    minutes: number;
    billableMinutes: number;
    draftCount: number;
  };
  approvals: TimeEntry[];
};

export type CalendarResponse = {
  from: string;
  to: string;
  items: Item[];
  projects: Project[];
};

export type CapacityRow = {
  userId: string;
  name: string;
  avatarUrl: string | null;
  minutes: number;
  unestimated: number;
  items: number;
  capacityMinutes: number;
  utilization: number;
};

export type CapacityResponse = {
  from: string;
  to: string;
  capacityHoursPerWeek: number;
  weeks: Array<{ start: string; end: string; rows: CapacityRow[] }>;
};

export type AnalyticsSummary = {
  rangeDays: number;
  generatedAt: string;
  throughput: {
    bucketDays: number;
    buckets: Array<{ label: string; start: number; created: number; closed: number }>;
  };
  backlogAge: Array<{ label: string; count: number }>;
  sla: {
    response: { met: number; breached: number; pending: number };
    resolve: { met: number; breached: number; pending: number };
    avgResponseMins: number | null;
    avgResolveMins: number | null;
    compliancePct: number | null;
  };
  cycleTime: { taskDays: number | null; ticketDays: number | null };
  time: {
    totalMinutes: number;
    billableMinutes: number;
    hourlyRate: number;
    currency: string;
    billableValue: number | null;
    utilization: Array<{
      userId: string;
      name: string;
      avatarUrl: string | null;
      minutes: number;
      billableMinutes: number;
      capacityMinutes: number;
      utilization: number;
    }>;
  };
  clients: Array<{ clientId: string | null; name: string; open: number; created: number; closed: number }>;
  thisWeek: {
    created: number;
    closed: number;
    overdue: number;
    minutes: number;
    billableMinutes: number;
    pendingApprovals: number;
    pendingTimesheets: number;
    openItems: number;
  };
  lastDigestAt: string | null;
};

export type TriageSuggestion = {
  priority: Priority;
  priorityReason: string;
  assigneeId: string | null;
  assigneeName: string | null;
  projectId: string | null;
  projectName: string | null;
  dueDate: string;
  tags: string[];
  questions: string[];
  duplicates: Array<{ id: string; reference: string; title: string; status: string; type: string; href: string }>;
  source: 'rules' | 'ai';
};

export type BulkPreviewRow = {
  id: string;
  reference: string;
  title: string;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  fields: string[];
};

export type BulkPreviewResponse = {
  previewId: string;
  expiresAt: string;
  total: number;
  rows: BulkPreviewRow[];
  skipped: Array<{ id: string; reference: string; title: string; reason: string }>;
};

export type SearchResults = {
  items: Array<{ id: string; reference: string; title: string; type: ItemType; status: string; priority: Priority; href: string }>;
  clients: Array<{ id: string; name: string; href: string }>;
  projects: Array<{ id: string; name: string; status: string; href: string }>;
  people: Array<{ id: string; name: string; email: string; href: string }>;
};

export type CommandPlan = {
  planId: string;
  summary: string;
  actions: Array<{ tool: string; label: string; args: Record<string, unknown> }>;
};

export type CommandApplyResult = {
  applied: number;
  results: Array<{ label: string; href: string | null; ok: boolean; error?: string }>;
  canUndo: boolean;
};

export type CopilotResult = {
  kind: string;
  result: string;
  steps?: string[];
  target?: string;
  similar?: Array<{ id: string; reference: string; title: string; status: string; type: ItemType; href: string }>;
};

export type VoiceExtraction = {
  planId: string;
  summary: string;
  decisions: string[];
  items: Array<{
    index: number;
    type: 'task' | 'ticket';
    title: string;
    description: string;
    priority: string;
    assignee: string | null;
    dueDate: string | null;
    project: string | null;
  }>;
};

export type AutoAssignResponse = {
  rows: Array<{ id: string; reference: string; title: string; assigneeId: string; name: string; reason: string }>;
  updated: number;
  undo: Array<{ id: string; values: Record<string, unknown> }>;
};

export type MyWeekResponse = {
  userId: string;
  name: string;
  from: string;
  days: Array<{ date: string; minutes: number; items: Item[] }>;
  overdue: Item[];
  unscheduled: Item[];
  totalMinutes: number;
  capacityMinutes: number;
};

export type TimeInsightsResponse = {
  weekStart: string;
  weekEnd: string;
  untracked: Array<{
    id: string;
    reference: string;
    title: string;
    type: ItemType;
    status: string;
    dueDate: string | null;
    closedAt: string | null;
    suggestedMinutes: number;
  }>;
  flags: Array<{ kind: string; date: string | null; message: string }>;
  running: Array<{ entryId: string; itemId: string; reference: string; title: string; minutes: number }>;
};

export type SavedBrief = {
  id: string;
  kind: 'team' | 'client' | 'project';
  refId: string | null;
  title: string;
  body: string;
  createdAt: string;
  createdBy: string | null;
};
