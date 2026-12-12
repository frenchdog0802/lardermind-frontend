import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
    guestInterruptToCta,
    isSignupRequired,
    isSignupRequiredMessage,
    withTimeout,
    withUnlock,
} from './approvalUnlock.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

describe('withUnlock', () => {
    it('unlocks after success', async () => {
        let locked = true;
        const v = await withUnlock(() => (locked = false), async () => 42);
        assert.equal(v, 42);
        assert.equal(locked, false);
    });

    it('unlocks after error, 401/403/404-style rejections and signup_required', async () => {
        for (const err of ['401', '403', '404', 'signup_required', 'network']) {
            let locked = true;
            await assert.rejects(
                withUnlock(() => (locked = false), async () => { throw new Error(err); }),
            );
            assert.equal(locked, false, err);
        }
    });

    it('unlocks after a timeout of a hung request', async () => {
        let locked = true;
        await assert.rejects(
            withUnlock(() => (locked = false), () => withTimeout(new Promise<never>(() => undefined), 20)),
            /timeout/,
        );
        assert.equal(locked, false);
    });
});

describe('signup_required detection', () => {
    it('detects the response code and stream error text', () => {
        assert.equal(isSignupRequired({ success: false, code: 'signup_required' }), true);
        assert.equal(isSignupRequired({ success: false, code: 'no_pending_action' }), false);
        assert.equal(isSignupRequired(null), false);
        assert.equal(isSignupRequiredMessage('{"code":"signup_required"}'), true);
        assert.equal(isSignupRequiredMessage('boom'), false);
    });

    it('treats any interrupt for a guest as a CTA', () => {
        assert.equal(guestInterruptToCta({ type: 'interrupt' }), true);
        assert.equal(guestInterruptToCta({ type: 'text' }), false);
    });
});

describe('guest CTA wiring', () => {
    it('GuestChatBox has no approval buttons and always unlocks in finally', () => {
        const src = read('components/GuestChatBox.tsx');
        assert.ok(!src.includes('pendingApproval'));
        assert.ok(!src.includes('guestApprove'));
        assert.match(src, /type: 'signup_cta'/);
        assert.match(src, /ai\.guestSignupCtaButton/);
        assert.match(src, /finally \{[\s\S]*setIsTyping\(false\)/);
    });

    it('AICookingAssistant resume unlocks via withUnlock and offers retry', () => {
        const src = read('components/AICookingAssistant.tsx');
        assert.match(src, /withUnlock\(/);
        assert.match(src, /withTimeout\(/);
        assert.match(src, /ai\.approvalRetry/);
    });

    it('CTA strings exist in every locale', () => {
        for (const l of ['en', 'zh', 'es', 'fr', 'de', 'ja']) {
            const ai = JSON.parse(read(`i18n/locales/${l}.json`)).ai;
            for (const k of ['guestSignupCtaMessage', 'guestSignupCtaButton', 'approvalRetry']) {
                assert.ok(typeof ai[k] === 'string' && ai[k].length > 0, `${l}.${k}`);
            }
        }
    });
});
