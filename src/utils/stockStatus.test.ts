import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { hasLinkedRecipe, stockTitleKey } from './stockStatus.ts';

describe('stock status', () => {
  it('detects linked recipes in either casing and rejects blanks', () => {
    assert.equal(hasLinkedRecipe({ recipe_id: 'abc' }), true);
    assert.equal(hasLinkedRecipe({ recipe_id: 12 }), true);
    assert.equal(hasLinkedRecipe({ recipeId: 'abc' }), true);
    assert.equal(hasLinkedRecipe({ recipe_id: '' }), false);
    assert.equal(hasLinkedRecipe({ recipe_id: null }), false);
    assert.equal(hasLinkedRecipe({}), false);
  });
  it('only says "no linked recipe" when there is no recipe', () => {
    assert.equal(stockTitleKey(undefined, true), 'stockChecking');
    assert.equal(stockTitleKey('unknown', true), 'stockUnavailable');
    assert.equal(stockTitleKey('unknown', false), 'stockUnknown');
    assert.equal(stockTitleKey('ok', false), 'stockOk');
    assert.equal(stockTitleKey('short', true), 'stockShort');
  });
});
