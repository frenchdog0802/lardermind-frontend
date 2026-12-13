import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { countInFolder, dedupeRecipes, recipeMatchesQuery } from './recipeList.ts';

describe('recipe list counts', () => {
  const a = { id: 'a', folder_id: 'u', meal_name: 'Soup', ingredients: [] };
  it('dedupes optimistic + refetched copies of the same id', () => {
    const list = [a, { ...a, meal_name: 'Soup v2' }, { id: 'b', folder_id: 'u', meal_name: 'Pie', ingredients: [] }];
    assert.equal(dedupeRecipes(list).length, 2);
    assert.equal(dedupeRecipes(list)[0]!.meal_name, 'Soup v2');
  });
  it('folder count equals the number of visible cards', () => {
    const list = [a, { ...a }, { id: 'c', folder_id: 'x', meal_name: '', ingredients: [] }];
    const cards = dedupeRecipes(list).filter(r => r.folder_id === 'u' && recipeMatchesQuery(r, ''));
    assert.equal(countInFolder(list, 'u', r => r.folder_id ?? ''), cards.length);
    assert.equal(cards.length, 1);
  });
  it('empty query keeps recipes with no ingredients or title', () => {
    assert.equal(recipeMatchesQuery({ id: 'z', ingredients: [] }, ''), true);
    assert.equal(recipeMatchesQuery({ id: 'z', meal_name: 'Soup' }, 'rice'), false);
    assert.equal(recipeMatchesQuery({ id: 'z', ingredients: [{ name: 'Rice' }] }, 'ric'), true);
  });
});

import { mergeDuplicateFolders } from './recipeList.ts';
describe('duplicate default folders', () => {
  it('merges two Uncategorized folders and aliases the extra id', () => {
    const r = mergeDuplicateFolders([
      { id: 'f1', name: 'Uncategorized' },
      { id: 'f2', name: 'uncategorized' },
      { id: 'f3', name: 'Soups' },
    ]);
    assert.deepEqual(r.folders.map(f => f.id), ['f1', 'f3']);
    assert.deepEqual(r.alias, { f2: 'f1' });
  });
});
