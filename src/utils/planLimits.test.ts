import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveAiLimit } from './planLimits.ts';

describe('resolveAiLimit', () => {
  it('uses weekly from the current backend shape', () => {
    assert.deepEqual(resolveAiLimit({ aiMessagesPerWeek: 50 }, 1), { count: 50, period: 'week' });
  });
  it('prefers weekly over legacy daily', () => {
    assert.deepEqual(resolveAiLimit({ aiMessagesPerWeek: 300, aiMessagesPerDay: 150 }, 1), { count: 300, period: 'week' });
  });
  it('accepts legacy daily only', () => {
    assert.deepEqual(resolveAiLimit({ aiMessagesPerDay: 20 }, 1), { count: 20, period: 'day' });
  });
  it('falls back when missing or invalid', () => {
    assert.deepEqual(resolveAiLimit({}, 50), { count: 50, period: 'week' });
    assert.deepEqual(resolveAiLimit(undefined, 300), { count: 300, period: 'week' });
    assert.deepEqual(resolveAiLimit({ aiMessagesPerWeek: NaN, aiMessagesPerDay: null }, 50), { count: 50, period: 'week' });
  });
});
