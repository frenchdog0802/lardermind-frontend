import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { describeAction, multiActionCount } from './multiAction.ts';
import { planPromptDate } from './planPrompt.ts';

const LOCALES = ['en', 'zh', 'es', 'fr', 'de', 'ja'];
const loc = (n: string) => JSON.parse(readFileSync(new URL(`../i18n/locales/${n}.json`, import.meta.url), 'utf8'));

describe('multiActionCount', () => {
  it('prefers actionCount, falls back to actions.length, else 0', () => {
    assert.equal(multiActionCount({ actionCount: 5, actions: [{}] }), 5);
    assert.equal(multiActionCount({ actions: [{}, {}, {}] }), 3);
    assert.equal(multiActionCount({}), 0);
    assert.equal(multiActionCount(undefined), 0);
  });
});

describe('describeAction', () => {
  it('labels meal plan, shopping and recipe actions', () => {
    assert.deepEqual(describeAction({ type: 'meal_plan_updated', data: { mealsScheduled: 7 } }), {
      key: 'ai.multiAction.mealsScheduled', params: { count: 7 } });
    assert.deepEqual(describeAction({ type: 'meal_plan_updated', data: { meals: [{}, {}] } }).params, { count: 2 });
    assert.deepEqual(describeAction({ type: 'shopping_list_updated', data: { itemsAdded: 4 } }), {
      key: 'ai.multiAction.itemsAdded', params: { count: 4 } });
    assert.deepEqual(describeAction({ type: 'recipe_created', data: { recipeName: 'Pasta' } }), {
      key: 'ai.multiAction.recipeCreated', params: { name: 'Pasta' } });
    assert.equal(describeAction({ type: 'recipe_created', data: {} }).key, 'ai.multiAction.recipeCreatedGeneric');
    assert.equal(describeAction({ type: 'weird' }).key, 'ai.multiAction.generic');
  });

  it('every label key exists in all locales', () => {
    for (const n of LOCALES) {
      const ma = loc(n).ai.multiAction;
      for (const k of ['completed', 'mealsScheduled', 'itemsAdded', 'recipeCreated', 'recipeCreatedGeneric',
        'recipeUpdated', 'recipeUpdatedGeneric', 'pantryUpdated', 'generic']) {
        assert.ok(typeof ma[k] === 'string' && ma[k], `${n}.ai.multiAction.${k}`);
      }
    }
  });
});

describe('7-day plan prompts', () => {
  it('planPromptDate is the local YYYY-MM-DD', () => {
    assert.equal(planPromptDate(new Date(2026, 0, 5, 23, 30)), '2026-01-05');
  });

  it('every plan entry point asks for 7 dinners starting today in every locale', () => {
    for (const n of LOCALES) {
      const d = loc(n);
      const prompts = [
        d.calendar.planWeekPrompt,
        d.ai.emptyPrompts.calendar,
        d.ai.emptyPrompts.planNoPantry,
        d.ai.suggestedPromptCards[2].prompt,
      ];
      for (const p of prompts) {
        assert.match(p, /\{\{date\}\}/, `${n}: ${p}`);
        assert.match(p, /7/, `${n}: ${p}`);
      }
    }
    assert.match(loc('en').calendar.planWeekPrompt, /^Plan 7 dinners, one per day for the next 7 days starting today \(\{\{date\}\}\)/);
  });

  it('wires auto-send and the date into the chat chip and buttons', () => {
    const read = (p: string) => readFileSync(new URL(`../components/${p}`, import.meta.url), 'utf8');
    assert.match(read('AICookingAssistant.tsx'), /sendPromptRef\.current\(prompt\)/);
    assert.match(read('AICookingAssistant.tsx'), /ai\.emptyPrompts\.calendar', \{ date: planPromptDate\(\) \}/);
    assert.match(read('PantryInventory.tsx'), /planNoPantry', \{ date: planPromptDate\(\) \}\), \{ autoSend: true \}/);
    assert.match(read('Calendar.tsx'), /planWeekPrompt', \{ date: planPromptDate\(\) \}\), \{ autoSend: true \}/);
    assert.match(read('SetupGuide.tsx'), /ai\.emptyPrompts\.calendar', \{ date: planPromptDate\(\) \}/);
  });
});
