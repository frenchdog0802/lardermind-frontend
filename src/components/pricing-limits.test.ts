import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const src = readFileSync(new URL('./PricingSection.tsx', import.meta.url), 'utf8');
describe('PricingSection', () => {
  it('no longer reads aiMessagesPerDay directly (backend returns per-week)', () => {
    assert.ok(!/\.aiMessagesPerDay/.test(src));
    assert.ok(src.includes('resolveAiLimit'));
  });
});
