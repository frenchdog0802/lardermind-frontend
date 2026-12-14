import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  finalizeIngredients,
  formatIngredientText,
  resolveAmount,
  splitNameSuffix,
  toNoteRow,
  toQuantityRow,
} from './vagueAmount.ts';

describe('splitNameSuffix', () => {
  it('splits full-width and ASCII suffixes', () => {
    assert.deepEqual(splitNameSuffix('black pepper（少許）'), { name: 'black pepper', note: '少許' });
    assert.deepEqual(splitNameSuffix('salt (a pinch)'), { name: 'salt', note: 'a pinch' });
  });
  it('leaves plain names alone', () => {
    assert.deepEqual(splitNameSuffix('salt'), { name: 'salt', note: '' });
    assert.deepEqual(splitNameSuffix('（少許）'), { name: '（少許）', note: '' });
  });
});

describe('resolveAmount', () => {
  it('uses amount_note', () => {
    assert.deepEqual(resolveAmount({ name: 'salt', quantity: 0, unit: '', amount_note: '適量' }), { name: 'salt', note: '適量', vague: true });
  });
  it('detects legacy suffix and strips it from the name', () => {
    const r = resolveAmount({ name: 'black pepper（少許）', quantity: 0, unit: '' });
    assert.deepEqual(r, { name: 'black pepper', note: '少許', vague: true });
  });
  it('treats 0 / null / empty quantity without a real unit as vague with no note', () => {
    for (const quantity of [0, null, '', '0'] as const) {
      const r = resolveAmount({ name: 'oil', quantity, unit: '' });
      assert.equal(r.vague, true);
      assert.equal(r.note, '');
    }
    assert.equal(resolveAmount({ name: 'oil', quantity: 0, unit: 'pcs' }).vague, true);
  });
  it('keeps concrete amounts', () => {
    assert.deepEqual(resolveAmount({ name: 'flour', quantity: 200, unit: 'g' }), { name: 'flour', note: '', vague: false });
    assert.equal(resolveAmount({ name: 'sugar', quantity: 0, unit: 'g' }).vague, false);
  });
});

describe('formatIngredientText', () => {
  it('never prints 0 / 0 pcs', () => {
    assert.equal(formatIngredientText({ name: 'black pepper', quantity: 0, unit: '', amount_note: 'a pinch' }), 'black pepper  a pinch');
    assert.equal(formatIngredientText({ name: 'salt (a pinch)', quantity: 0, unit: 'pcs' }), 'salt  a pinch');
    assert.equal(formatIngredientText({ name: 'oil', quantity: 0, unit: 'pcs' }), 'oil');
    assert.ok(!/\b0\b/.test(formatIngredientText({ name: 'oil', quantity: '', unit: '' })));
  });
  it('prints concrete amounts', () => {
    assert.equal(formatIngredientText({ name: 'flour', quantity: 200, unit: 'g' }), 'flour 200 g');
  });
});

describe('form helpers', () => {
  it('toNoteRow moves a legacy suffix into the note and cleans the name', () => {
    assert.deepEqual(toNoteRow({ name: 'salt (a pinch)', quantity: 0, unit: '' }), { name: 'salt', quantity: 0, unit: '', amount_note: 'a pinch' });
  });
  it('toQuantityRow restores a positive quantity and unit', () => {
    assert.deepEqual(toQuantityRow({ name: 'salt', quantity: 0, unit: '', amount_note: 'x' }, 'g'), { name: 'salt', quantity: 1, unit: 'g' });
  });
  it('finalizeIngredients sends vague rows as quantity 0, unit "", amount_note', () => {
    const out = finalizeIngredients([
      { name: 'pepper（少許）', quantity: 3, unit: 'g', amount_note: ' 少許 ' },
      { name: 'flour', quantity: 2, unit: 'cup' },
    ], 'g');
    assert.deepEqual(out[0], { name: 'pepper', quantity: 0, unit: '', amount_note: '少許' });
    assert.deepEqual(out[1], { name: 'flour', quantity: 2, unit: 'cup' });
  });
  it('blank note falls back to a concrete quantity (never 0 pcs)', () => {
    const [row] = finalizeIngredients([{ name: 'salt', quantity: 0, unit: '', amount_note: '  ' }], 'g');
    assert.deepEqual(row, { name: 'salt', quantity: 1, unit: 'g' });
  });
});

import { cleanIngredientName as cleanName, splitNameSuffix as splitSuffix } from './vagueAmount.ts';
describe('idempotent suffix strip', () => {
  it('removes every repeated full/half width suffix', () => {
    assert.deepEqual(splitSuffix('鹽（一小撮）（一小撮）（一小撮）'), { name: '鹽', note: '一小撮' });
    assert.deepEqual(splitSuffix('black pepper (a pinch) (a pinch)'), { name: 'black pepper', note: 'a pinch' });
    assert.deepEqual(splitSuffix('蒜（少許） (適量)'), { name: '蒜', note: '少許' });
    assert.equal(cleanName(cleanName('鹽（一小撮）（一小撮）')), '鹽');
    assert.equal(cleanName('Tomato'), 'Tomato');
  });
});
