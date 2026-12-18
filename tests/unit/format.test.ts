import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  avatarTint,
  dueLabel,
  formatDate,
  formatMinutes,
  formatNumber,
  formatShortDate,
  initials,
  isOverdue,
  statusMeta,
  toInputDate,
} from '../../lib/format';

describe('status labels', () => {
  it('maps task and ticket statuses', () => {
    assert.equal(statusMeta('in_progress').label, 'In progress');
    assert.equal(statusMeta('backlog').tone, 'neutral');
    assert.equal(statusMeta('done').tone, 'success');
    assert.equal(statusMeta('waiting_client').label, 'Waiting on client');
    assert.equal(statusMeta('resolved').tone, 'success');
  });

  it('falls back to a spaced label for unknown statuses', () => {
    assert.deepEqual(statusMeta('on_hold'), { label: 'on hold', tone: 'neutral' });
  });
});

describe('dates', () => {
  it('formats a date and returns empty for bad input', () => {
    assert.equal(formatDate('2026-01-14T12:00:00Z'), '14 Jan 2026');
    assert.equal(formatDate(null), '');
    assert.equal(formatDate('nope'), '');
  });

  it('short date drops the year for the current year', () => {
    const now = new Date();
    const thisYear = new Date(now.getFullYear(), 5, 10, 12);
    assert.equal(formatShortDate(thisYear), '10 Jun');
    assert.match(formatShortDate('2020-06-10T12:00:00Z'), /2020/);
    assert.equal(formatShortDate('bad'), '');
  });

  it('toInputDate makes a YYYY-MM-DD value', () => {
    assert.equal(toInputDate('2026-01-14T09:00:00.000Z'), '2026-01-14');
    assert.equal(toInputDate(null), '');
    assert.equal(toInputDate('bad'), '');
  });

  it('dueLabel covers today, tomorrow, late and future', () => {
    const day = (offset: number) => {
      const date = new Date();
      date.setDate(date.getDate() + offset);
      date.setHours(12, 0, 0, 0);
      return date.toISOString();
    };
    assert.deepEqual(dueLabel(day(0)), { text: 'Due today', tone: 'warning' });
    assert.deepEqual(dueLabel(day(1)), { text: 'Due tomorrow', tone: 'warning' });
    assert.deepEqual(dueLabel(day(-1)), { text: '1 day late', tone: 'danger' });
    assert.deepEqual(dueLabel(day(-5)), { text: '5 days late', tone: 'danger' });
    assert.equal(dueLabel(day(2)).text, 'Due in 2 days');
    assert.equal(dueLabel(day(30)).tone, 'neutral');
    assert.deepEqual(dueLabel(null), { text: '', tone: 'neutral' });
    assert.deepEqual(dueLabel('bad'), { text: '', tone: 'neutral' });
  });

  it('isOverdue ignores closed work and empty dates', () => {
    assert.equal(isOverdue(null), false);
    assert.equal(isOverdue('2000-01-01T00:00:00Z'), true);
    assert.equal(isOverdue('2000-01-01T00:00:00Z', 'done'), false);
    assert.equal(isOverdue('2000-01-01T00:00:00Z', 'resolved'), false);
    assert.equal(isOverdue('2000-01-01T00:00:00Z', 'closed'), false);
    assert.equal(isOverdue('2999-01-01T00:00:00Z'), false);
  });
});

describe('numbers and names', () => {
  it('formatMinutes handles zero, minutes and hours', () => {
    assert.equal(formatMinutes(0), '0 min');
    assert.equal(formatMinutes(-5), '0 min');
    assert.equal(formatMinutes(45), '45 min');
    assert.equal(formatMinutes(60), '1 h');
    assert.equal(formatMinutes(95), '1 h 35 min');
  });

  it('formatNumber adds thousand separators', () => {
    assert.equal(formatNumber(1234), '1,234');
    assert.equal(formatNumber(0), '0');
  });

  it('initials takes at most two initials', () => {
    assert.equal(initials('Amina Yusuf'), 'AY');
    assert.equal(initials('Lena Fischer'), 'LF');
    assert.equal(initials(' Prince '), 'P');
    assert.equal(initials(''), '');
  });

  it('avatarTint is stable and uses a token class', () => {
    assert.equal(avatarTint('Amina Yusuf'), avatarTint('Amina Yusuf'));
    assert.match(avatarTint('Noah Berg'), /^bg-\[var\(--/);
  });
});
