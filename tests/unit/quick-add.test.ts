import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseQuickAdd } from '../../lib/quick-add';

const now = new Date(2026, 11, 17, 10, 0, 0); // Thursday 17 Dec 2026 (local)
const data = {
  now,
  projects: [
    { id: 'p1', name: 'Northwind website', clientId: 'c1' },
    { id: 'p2', name: 'Intake form', clientId: null },
  ],
  clients: [{ id: 'c1', name: 'Northwind Coffee' }],
  people: [
    { id: 'u1', name: 'Amina Yusuf' },
    { id: 'u2', name: 'Noah Berg' },
  ],
};

describe('parseQuickAdd', () => {
  it('returns an empty title for blank input', () => {
    assert.deepEqual(parseQuickAdd('', data), { title: '', found: [] });
    assert.deepEqual(parseQuickAdd('  , ; ', data), { title: '', found: [] });
  });

  it('reads priority and due date from comma pieces', () => {
    const result = parseQuickAdd('Fix footer, high, due tomorrow', data);
    assert.equal(result.title, 'Fix footer');
    assert.equal(result.priority, 'high');
    assert.equal(result.dueDate, '2026-12-18');
    assert.ok(result.found.some((row) => row.startsWith('Priority')));
    assert.ok(result.found.some((row) => row.startsWith('Due')));
  });

  it('maps medium to normal', () => {
    assert.equal(parseQuickAdd('Write copy, medium', data).priority, 'normal');
    assert.equal(parseQuickAdd('Write copy, p: urgent', data).priority, 'urgent');
  });

  it('reads inline due dates like friday or in 3 days', () => {
    // 17 Dec 2026 is a Thursday; friday is tomorrow.
    assert.equal(parseQuickAdd('Call client due friday', data).dueDate, '2026-12-18');
    assert.equal(parseQuickAdd('Call client by tomorrow', data).title, 'Call client');
    assert.equal(parseQuickAdd('Review, in 3 days', data).dueDate, '2026-12-20');
    assert.equal(parseQuickAdd('Plan, next week', data).dueDate, '2026-12-24');
    assert.equal(parseQuickAdd('Ship, 20 Dec', data).dueDate, '2026-12-20');
    assert.equal(parseQuickAdd('Ship, 2026-12-22', data).dueDate, '2026-12-22');
  });

  it('moves a past day/month date to next year', () => {
    assert.equal(parseQuickAdd('Renew, 5 Jan', data).dueDate, '2027-01-05');
  });

  it('ignores an impossible date', () => {
    const result = parseQuickAdd('Odd, 2026-02-31', data);
    assert.equal(result.dueDate, undefined);
  });

  it('finds an @mention assignee and removes it from the title', () => {
    const result = parseQuickAdd('Fix login @Noah', data);
    assert.equal(result.assigneeId, 'u2');
    assert.equal(result.title, 'Fix login');
  });

  it('finds a person after "for" first', () => {
    const result = parseQuickAdd('Prepare demo for Amina', data);
    assert.equal(result.assigneeId, 'u1');
    assert.equal(result.title, 'Prepare demo');
  });

  it('finds a project after "for" and copies its client', () => {
    const result = parseQuickAdd('Fix footer for Northwind website', data);
    assert.equal(result.projectId, 'p1');
    assert.equal(result.clientId, 'c1');
    assert.equal(result.title, 'Fix footer');
  });

  it('falls back to a client after "for"', () => {
    const result = parseQuickAdd('Send report for Northwind Coffee', data);
    assert.equal(result.clientId, 'c1');
    assert.equal(result.projectId, undefined);
    assert.equal(result.title, 'Send report');
  });

  it('keeps unknown trailing words in the title', () => {
    const result = parseQuickAdd('Something for nobody here', data);
    assert.equal(result.title, 'Something for nobody here');
    assert.equal(result.priority, undefined);
  });

  it('matches single-word weekday and priority at the same time', () => {
    const result = parseQuickAdd('Water plants, low, friday', data);
    assert.equal(result.title, 'Water plants');
    assert.equal(result.priority, 'low');
    assert.equal(result.dueDate, '2026-12-18');
  });
});
