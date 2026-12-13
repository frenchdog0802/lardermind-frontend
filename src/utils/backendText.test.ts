import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { localizeBackendText } from './backendText.ts';

const t = (k: string) => `T:${k}`;
describe('localizeBackendText', () => {
  it('maps known English placeholders', () => {
    assert.equal(localizeBackendText(t, 'New chat'), 'T:nav.newChat');
    assert.equal(localizeBackendText(t, 'Approved Kitchen Updates'), 'T:ai.sessionTitleApproved');
    assert.equal(localizeBackendText(t, 'Rejected kitchen updates'), 'T:ai.sessionTitleRejected');
    assert.equal(localizeBackendText(t, 'Thinking about your meal…'), 'T:ai.statusThinking');
    assert.equal(localizeBackendText(t, 'That approval was handled.'), 'T:ai.approvalResolved');
  });
  it('passes unknown text through', () => {
    assert.equal(localizeBackendText(t, 'Pasta night'), 'Pasta night');
    assert.equal(localizeBackendText(t, ''), '');
  });
});

import { localizeFolderName, toolStatusText } from './backendText.ts';
describe('status + folder text', () => {
  it('maps tool names to UI-language status keys', () => {
    assert.equal(toolStatusText(t, 'planMeals'), 'T:ai.statusPlanning');
    assert.equal(toolStatusText(t, 'listPantry'), 'T:ai.statusPantryCheck');
    assert.equal(toolStatusText(t, 'somethingNew'), 'T:ai.statusDefault');
    assert.equal(toolStatusText(t, undefined), 'T:ai.statusDefault');
  });
  it('maps thinking status in any backend language', () => {
    assert.equal(localizeBackendText(t, '正在思考你的餐點…'), 'T:ai.statusThinking');
  });
  it('localizes only the default Uncategorized folder', () => {
    assert.equal(localizeFolderName(t, 'Uncategorized'), 'T:recipes.uncategorized');
    assert.equal(localizeFolderName(t, 'Desserts'), 'Desserts');
  });
});

describe('embedded approval placeholders', () => {
  it('localizes a stored placeholder inside a longer message', () => {
    assert.equal(localizeBackendText(t, 'Done. That approval was handled.'), 'Done. T:ai.approvalResolved');
    assert.equal(localizeBackendText(t, 'I did not make those changes.'), 'T:ai.changesRejected');
  });
});
