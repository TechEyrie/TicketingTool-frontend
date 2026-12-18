import { PRIORITY_META } from './format';
import type { Priority } from './types';

export type QuickAddPreset = {
  title: string;
  priority?: Priority;
  dueDate?: string;
  projectId?: string;
  clientId?: string;
  assigneeId?: string;
  /** Plain words for what was read from the line, shown in the form. */
  found: string[];
};

type QuickAddData = {
  projects: Array<{ id: string; name: string; clientId?: string | null }>;
  clients: Array<{ id: string; name: string }>;
  people: Array<{ id: string; name: string }>;
  now?: Date;
};

const WEEKDAYS: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

function iso(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(now: Date, days: number): Date {
  const date = startOfDay(now);
  date.setDate(date.getDate() + days);
  return date;
}

/** Reads "today", "tomorrow", "friday", "next week", "in 3 days", "2026-12-20" or "20 Dec". */
function parseDue(token: string, now: Date): string | null {
  const value = token
    .trim()
    .toLowerCase()
    .replace(/^(?:due|by|on)\s+/, '')
    .replace(/\s+/g, ' ');
  if (!value) return null;

  if (value === 'today') return iso(startOfDay(now));
  if (value === 'tomorrow') return iso(addDays(now, 1));
  if (value === 'next week') return iso(addDays(now, 7));

  const inDays = /^in (\d{1,3}) days?$/.exec(value);
  if (inDays) return iso(addDays(now, Number(inDays[1])));

  const weekday = /^(next )?([a-z]+)$/.exec(value);
  if (weekday) {
    const target = WEEKDAYS[weekday[2]!.slice(0, 3)];
    if (target !== undefined) {
      let delta = (target - now.getDay() + 7) % 7;
      if (weekday[1] && delta === 0) delta = 7;
      return iso(addDays(now, delta));
    }
  }

  const isoDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (isoDate) {
    const date = new Date(Number(isoDate[1]), Number(isoDate[2]) - 1, Number(isoDate[3]));
    if (!Number.isNaN(date.getTime()) && date.getMonth() === Number(isoDate[2]) - 1) return iso(date);
    return null;
  }

  const dayMonth = /^(\d{1,2})\s+([a-z]{3,})[a-z]*$/.exec(value);
  const monthDay = /^([a-z]{3,})[a-z]*\s+(\d{1,2})$/.exec(value);
  const day = dayMonth ? Number(dayMonth[1]) : monthDay ? Number(monthDay[2]) : 0;
  const monthWord = dayMonth ? dayMonth[2]!.slice(0, 3) : monthDay ? monthDay[1]!.slice(0, 3) : '';
  const month = MONTHS[monthWord];
  if (day && month) {
    const thisYear = new Date(now.getFullYear(), month - 1, day);
    const date = thisYear.getTime() < startOfDay(now).getTime() ? new Date(now.getFullYear() + 1, month - 1, day) : thisYear;
    return iso(date);
  }
  return null;
}

function findByName<T extends { name: string }>(items: T[], raw: string): T | null {
  const lower = raw.toLowerCase().trim();
  if (!lower) return null;
  return (
    items.find((item) => item.name.toLowerCase() === lower) ??
    items.find((item) => item.name.toLowerCase().split(/\s+/)[0] === lower) ??
    items.find((item) => item.name.toLowerCase().startsWith(lower)) ??
    null
  );
}

/**
 * Turns one line into form values:
 * "Fix footer for Northwind, high, due Friday" -> title, project, priority and due date.
 * Nothing is saved here. The caller opens the normal form for a check first.
 */
export function parseQuickAdd(input: string, data: QuickAddData): QuickAddPreset {
  const now = data.now ?? new Date();
  const found: string[] = [];
  const segments = input
    .split(/[,;]+/)
    .map((segment) => segment.trim())
    .filter(Boolean);
  if (segments.length === 0) return { title: '', found };

  let priority: Priority | undefined;
  let dueDate: string | undefined;

  // Trailing comma pieces: "high", "urgent", "due Friday", "tomorrow".
  let changed = true;
  while (segments.length > 1 && changed) {
    changed = false;
    const last = segments[segments.length - 1]!;

    if (!priority) {
      const word = /^(?:(?:priority|prio|p)\s*[:=]?\s*)?(low|normal|medium|high|urgent)$/i.exec(last);
      if (word) {
        const raw = word[1]!.toLowerCase();
        priority = raw === 'medium' ? 'normal' : (raw as Priority);
        found.push(`Priority: ${PRIORITY_META[priority].label}`);
        segments.pop();
        changed = true;
        continue;
      }
    }
    if (!dueDate) {
      const due = parseDue(last, now);
      if (due) {
        dueDate = due;
        found.push(`Due: ${due}`);
        segments.pop();
        changed = true;
      }
    }
  }

  let title = segments.join(', ');

  // "due Friday" or "by tomorrow" at the end, even without a comma.
  if (!dueDate) {
    const inline = /\s+(?:due|by)\s+([a-z0-9][a-z0-9 -]{0,24})$/i.exec(title);
    const parsed = inline ? parseDue(inline[1]!.trim(), now) : null;
    if (inline && parsed) {
      dueDate = parsed;
      found.push(`Due: ${parsed}`);
      title = title.slice(0, inline.index).trim();
    }
  }

  let assignee: { id: string; name: string } | null = null;
  let project: { id: string; name: string; clientId?: string | null } | null = null;
  let client: { id: string; name: string } | null = null;

  // "@Name" anywhere in the line.
  const mention = /(?:^|\s)@([\p{L}][\p{L}\d._-]*(?:\s+[\p{L}][\p{L}\d._-]*)?)/u.exec(title);
  if (mention) {
    const person = findByName(data.people, mention[1]!);
    if (person) {
      assignee = person;
      found.push(`Assignee: ${person.name}`);
      title = (title.slice(0, mention.index) + title.slice(mention.index + mention[0].length)).trim();
    }
  }

  // "for X" at the end: a person first, then a project, then a client.
  const forMatch = /\s+for\s+(.+)$/i.exec(title);
  if (forMatch) {
    const name = forMatch[1]!.trim().replace(/^@/, '');
    const person = !assignee ? findByName(data.people, name) : null;
    if (person) {
      assignee = person;
      found.push(`Assignee: ${person.name}`);
      title = title.slice(0, forMatch.index).trim();
    } else {
      const asProject = findByName(data.projects, name);
      const asClient = findByName(data.clients, name);
      if (asProject && (!asClient || asProject.name.length >= asClient.name.length)) {
        project = asProject;
        found.push(`Project: ${asProject.name}`);
        title = title.slice(0, forMatch.index).trim();
      } else if (asClient) {
        client = asClient;
        found.push(`Client: ${asClient.name}`);
        title = title.slice(0, forMatch.index).trim();
      }
    }
  }

  const preset: QuickAddPreset = {
    title: title.replace(/\s{2,}/g, ' ').replace(/^[\s,;:-]+|[\s,;:-]+$/g, '').trim(),
    found,
  };
  if (priority) preset.priority = priority;
  if (dueDate) preset.dueDate = dueDate;
  if (assignee) preset.assigneeId = assignee.id;
  if (project) {
    preset.projectId = project.id;
    if (project.clientId) preset.clientId = project.clientId;
  } else if (client) {
    preset.clientId = client.id;
  }
  return preset;
}
