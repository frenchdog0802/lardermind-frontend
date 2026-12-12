import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { weekdayLabels } from './calendarDates.ts';
import { DEFAULT_RECIPE_UNIT, withDisplayedUnits, resolveSelectedUnit, unitSelectOptions } from './units.ts';

describe('add-recipe units', () => {
  it('default matches what the select displays', () => {
    assert.equal(DEFAULT_RECIPE_UNIT, resolveSelectedUnit('', unitSelectOptions(undefined, 'metric', false)));
    assert.equal(DEFAULT_RECIPE_UNIT, resolveSelectedUnit('', unitSelectOptions(undefined, 'imperial', false)));
  });
  it('blank units become g, chosen units are kept', () => {
    const rows = withDisplayedUnits([{ name: 'Potato', unit: '' }, { name: 'Salt', unit: undefined }, { name: 'Egg', unit: 'pcs' }, { name: 'Milk', unit: 'ml' }]);
    assert.deepEqual(rows.map(r => r.unit), ['g', 'g', 'pcs', 'ml']);
  });
});

describe('weekdayLabels', () => {
  const locales = ['en-US', 'zh-TW', 'es-ES', 'fr-FR', 'de-DE', 'ja-JP'];
  it('returns 7 labels per locale, Sunday first', () => {
    for (const l of locales) assert.equal(new Set(weekdayLabels(l)).size, 7, l);
    assert.equal(weekdayLabels('en-US')[0], 'Sun');
    assert.equal(weekdayLabels('zh-TW')[0], '週日');
    assert.equal(weekdayLabels('ja-JP')[0], '日');
  });
  it('is localized (not English) for zh', () => {
    assert.ok(!weekdayLabels('zh-TW').includes('Mon'));
  });
});
