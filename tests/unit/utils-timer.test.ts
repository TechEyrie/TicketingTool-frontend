import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { cn, plural, timeAgo } from '../../lib/utils';
import { ApiError } from '../../lib/api';

describe('cn', () => {
  it('joins classes and lets later Tailwind classes win', () => {
    assert.equal(cn('a', false && 'b', 'c'), 'a c');
    assert.equal(cn('p-2', 'p-4'), 'p-4');
  });
});

describe('plural', () => {
  it('handles one and many', () => {
    assert.equal(plural(1, 'item'), '1 item');
    assert.equal(plural(2, 'item'), '2 items');
    assert.equal(plural(0, 'entry', 'entries'), '0 entries');
  });
});

describe('timeAgo', () => {
  it('says just now for recent and bad values', () => {
    assert.equal(timeAgo(new Date()), 'just now');
    assert.equal(timeAgo('not a date'), 'just now');
  });

  it('formats minutes, hours and days', () => {
    assert.match(timeAgo(new Date(Date.now() - 5 * 60_000)), /5 minutes ago/);
    assert.match(timeAgo(new Date(Date.now() - 3 * 60 * 60_000)), /3 hours ago/);
    assert.match(timeAgo(new Date(Date.now() - 2 * 86_400_000)), /2 days ago/);
  });
});

describe('ApiError', () => {
  it('exposes status, auth, offline and field helpers', () => {
    const error = new ApiError(400, 'Bad', 'bad_request', { field: 'title' });
    assert.equal(error.isAuth, false);
    assert.equal(error.isOffline, false);
    assert.equal(error.field, 'title');
    assert.equal(new ApiError(401, 'No').isAuth, true);
    assert.equal(new ApiError(0, 'Off').isOffline, true);
    assert.equal(new ApiError(500, 'Oops').field, null);
  });
});
