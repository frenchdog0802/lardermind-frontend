import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { applyStreamEvent, mergeStreamedFinal, type StreamEvent, type StreamView } from './streamMerge.ts';

const PRE = "I'll check your preferences, pantry, and saved recipes first...";
const POST = 'Here is your plan. '.repeat(60).trim();

function replay(events: StreamEvent[]) {
    let state: StreamView = { content: '', settled: false };
    const lengths: number[] = [];
    for (const e of events) {
        state = applyStreamEvent(state, e);
        lengths.push(state.content.length);
    }
    return { state, lengths };
}
function assertNeverShrinks(lengths: number[]) {
    for (let i = 1; i < lengths.length; i++) {
        assert.ok((lengths[i] ?? 0) >= (lengths[i - 1] ?? 0), `content shrank at step ${i}: ${lengths[i - 1]} -> ${lengths[i]}`);
    }
}
const tokens = (text: string, n: number): StreamEvent[] => {
    const size = Math.ceil(text.length / n);
    const out: StreamEvent[] = [];
    for (let i = 0; i < text.length; i += size) out.push({ kind: 'token', text: text.slice(i, i + size) });
    return out;
};

describe('mergeStreamedFinal', () => {
    it('uses the final text when it contains the streamed text', () => {
        assert.equal(mergeStreamedFinal('Hello', 'Hello world'), 'Hello world');
        assert.equal(mergeStreamedFinal('Hello  world', 'Hello world!'), 'Hello world!');
    });
    it('keeps streamed text when the final does not start with it', () => {
        assert.equal(mergeStreamedFinal('Checking...', 'Plan'), 'Checking...\n\nPlan');
    });
    it('keeps streamed text when the final is shorter', () => {
        assert.equal(mergeStreamedFinal('Sure, adding eggs.', 'Sure'), 'Sure, adding eggs.\n\nSure');
    });
    it('does not duplicate when the final is the last streamed segment', () => {
        assert.equal(mergeStreamedFinal('A\n\nB', 'B'), 'A\n\nB');
    });
    it('returns the final text when nothing was streamed', () => {
        assert.equal(mergeStreamedFinal('', 'Final'), 'Final');
    });
});

describe('captured stream sequences', () => {
    it('plan request: token x9, status, reset, tokens, title, done(post-reset text only)', () => {
        const { state, lengths } = replay([
            { kind: 'status', message: 'Thinking' },
            ...tokens(PRE, 9),
            { kind: 'status', message: 'Checking your pantry…' },
            { kind: 'reset' },
            ...tokens(POST, 122),
            { kind: 'session_title' },
            { kind: 'done', message: POST },
        ]);
        assertNeverShrinks(lengths);
        assert.ok(state.content.startsWith(PRE));
        assert.ok(state.content.endsWith(POST));
        assert.equal(state.settled, true);
    });

    it('new server: separator token + done containing everything is used as-is', () => {
        const full = `${PRE}\n\n${POST}`;
        const { state, lengths } = replay([
            ...tokens(PRE, 9),
            { kind: 'status', message: 'Checking…' },
            { kind: 'token', text: '\n\n' },
            ...tokens(POST, 50),
            { kind: 'done', message: full },
        ]);
        assertNeverShrinks(lengths);
        assert.equal(state.content, full);
    });

    it('simple question: tokens then done equal to streamed text', () => {
        const text = 'A simple answer. '.repeat(10).trim();
        const { state, lengths } = replay([
            { kind: 'status', message: 'Thinking' },
            ...tokens(text, 74),
            { kind: 'session_title' },
            { kind: 'done', message: text },
        ]);
        assertNeverShrinks(lengths);
        assert.equal(state.content, text);
    });

    it('interrupt with a short message keeps the streamed text', () => {
        const { state, lengths } = replay([
            ...tokens('Sure, adding eggs to your list.', 5),
            { kind: 'status', message: 'Adding to shopping list…' },
            { kind: 'reset' },
            { kind: 'interrupt', message: 'Approval needed' },
        ]);
        assertNeverShrinks(lengths);
        assert.ok(state.content.startsWith('Sure, adding eggs to your list.'));
        assert.ok(state.content.includes('Approval needed'));
    });
});
