import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { classifyNutritionFailure, formatGrams, readNutrition } from './nutrition.ts';

describe('readNutrition', () => {
  it('hides when absent (older backend) or null', () => {
    assert.equal(readNutrition({}), null);
    assert.equal(readNutrition({ nutrition: null }), null);
    assert.equal(readNutrition(undefined), null);
  });
  it('rejects malformed / out-of-range values', () => {
    assert.equal(readNutrition({ nutrition: { kcal: 99999, protein_g: 1, carbs_g: 1, fat_g: 1 } }), null);
    assert.equal(readNutrition({ nutrition: { kcal: 100, protein_g: 1, carbs_g: 1 } as never }), null);
  });
  it('returns valid nutrition incl. optional fields', () => {
    const n = { kcal: 520, protein_g: 31.3, carbs_g: 48, fat_g: 22, fiber_g: 6, source: 'llm' as const, updated_at: 1 };
    assert.deepEqual(readNutrition({ nutrition: n }), n);
  });
});

describe('formatGrams', () => {
  it('trims trailing zero', () => {
    assert.equal(formatGrams(48), '48');
    assert.equal(formatGrams(31.34), '31.3');
  });
});

describe('classifyNutritionFailure', () => {
  it('maps contract codes', () => {
    assert.equal(classifyNutritionFailure({ code: 'pro_required', statusCode: 403 }), 'pro_required');
    assert.equal(classifyNutritionFailure({ code: 'signup_required', statusCode: 403 }), 'signup_required');
    assert.equal(classifyNutritionFailure({ code: 'rate_limited', statusCode: 429 }), 'rate_limited');
    assert.equal(classifyNutritionFailure({ code: 'nutrition_estimate_failed', statusCode: 502 }), 'failed');
  });
});
