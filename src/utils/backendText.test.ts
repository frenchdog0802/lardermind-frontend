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
