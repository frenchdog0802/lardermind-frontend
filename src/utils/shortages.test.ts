import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bannerViewModel, missingForDay, shortageText } from './shortages.ts';
import { splitInstructionSteps } from './recipeSteps.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const fixture = JSON.parse(readFileSync(join(root, 'src/test-fixtures/banner-fixture.json'), 'utf8'));
const data = fixture.response.data;

describe('banner view model (backend fixture)', () => {
  const vm = bannerViewModel(data.banner);

  it('renders need / onList / toTaste exactly as returned, in order', () => {
    assert.deepEqual(vm.need.lines.map((l) => l.text), ['雞蛋 3個', '番茄 210 g', '雞腿肉 300 g']);
    assert.deepEqual(vm.onList.lines.map((l) => l.text), ['米 200 g']);
    assert.deepEqual(vm.toTaste.lines.map((l) => l.text), ['鹽 一小撮', '黑胡椒 to taste']);
    assert.equal(vm.need.lines[1].listed, '510 g');
    assert.equal(vm.need.lines[0].listed, null);
  });

  it('counts come from the server and match the lists', () => {
    assert.equal(vm.need.count, data.banner.needCount);
    assert.equal(vm.onList.count, data.banner.onListCount);
    assert.equal(vm.toTaste.count, data.banner.toTasteCount);
    assert.equal(vm.need.count, vm.need.lines.length);
    assert.equal(vm.onList.count, vm.onList.lines.length);
    assert.equal(vm.toTaste.count, vm.toTaste.lines.length);
  });

  it('is stable across repeated calls and each key is in exactly one section', () => {
    const first = JSON.stringify(vm);
    for (let i = 0; i < 5; i++) assert.equal(JSON.stringify(bannerViewModel(data.banner)), first);
    const keys = [...vm.need.lines, ...vm.onList.lines, ...vm.toTaste.lines].map((l) => l.key);
    assert.equal(new Set(keys).size, keys.length);
  });
});

describe('day lines', () => {
  it('show only numeric shortages not on the shopping list, with server labels', () => {
    const rows = data.meals.flatMap((m: { shortages: never[] }) => missingForDay(m.shortages));
    assert.deepEqual(rows.map(shortageText), ['雞蛋 3個', '番茄 6個', '雞腿肉 300 g']);
    for (const m of data.meals) assert.ok(!missingForDay(m.shortages).some((s) => s.vague));
  });
});

describe('recipe steps', () => {
  it('a 3-line manual recipe is sent as-is (no client split on save)', () => {
    const src = readFileSync(join(root, 'src/components/RecipeManager.tsx'), 'utf8');
    const text = 'Chop onions\nFry for 5 min\nServe';
    // The textarea handler stores the raw text and save passes it through untouched.
    assert.match(src, /const instructions = text as unknown as string\[\]/);
    assert.match(src, /instructions: newRecipe\.instructions,/);
    assert.doesNotMatch(src, /instructions: splitInstructionSteps\((newRecipe|selectedRecipe)\.instructions\)/);
    // Display-only splitting still yields 3 steps from the same text.
    assert.equal(splitInstructionSteps(text).length, 3);
  });
});
