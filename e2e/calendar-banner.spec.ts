import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { mockApi, emptyBanner } from './helpers/mockApi';
import { navigateToView } from './helpers/navigation';

// Real backend response (banner contract, round 11). The client must render it verbatim.
const fixture = JSON.parse(readFileSync('src/test-fixtures/banner-fixture.json', 'utf8'));
const availability = fixture.response.data;

test.use({ viewport: { width: 375, height: 800 } });

const setup = async (page: import('@playwright/test').Page, extra: Parameters<typeof mockApi>[1] = {}) => {
  await page.clock.install({ time: new Date('2026-12-14T10:00:00') });
  const state = await mockApi(page, {
    availability,
    afterAdd: { ...availability, version: 'v-after', banner: { ...emptyBanner, onList: availability.banner.need, onListCount: 3 } },
    mealplans: availability.meals.map((m: Record<string, unknown>) => ({
      id: m.meal_plan_id, meal_type: m.meal_type, serving_date: m.serving_date, meal_name: m.meal_name, status: 'PLANNED',
    })),
    ...extra,
  });
  await navigateToView(page, 'calendar');
  return state;
};

test('banner renders the server banner and stays identical across re-renders', async ({ page }) => {
  const state = await setup(page);
  const banner = page.getByTestId('week-shortage-banner');
  await expect(banner).toBeVisible();
  await expect(page.getByTestId('banner-need')).toContainText('雞蛋 3個');
  await expect(page.getByTestId('banner-need')).toContainText('番茄 210 g');
  await expect(page.getByTestId('banner-onList')).toContainText('米 200 g');
  await expect(page.getByTestId('banner-toTaste')).toContainText('鹽 一小撮');
  const first = await banner.innerText();
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: /Prev/ }).click();
    await page.getByRole('button', { name: /Next/ }).click();
    await expect(banner).toBeVisible();
    expect(await banner.innerText()).toBe(first);
  }
  // Exactly the visible week (Sun 2026-12-13 .. Sat 2026-12-19), UI language passed through.
  expect(state.availabilityQueries.some((q) => q.includes('from=2026-12-13') && q.includes('to=2026-12-19') && q.includes('lang='))).toBe(true);
});

test('Add missing sends exactly one POST and re-renders from the returned availability', async ({ page }) => {
  const state = await setup(page);
  await page.getByRole('button', { name: /add all missing/i }).click();
  await expect(page.getByTestId('banner-need')).toHaveCount(0);
  const posts = state.requests.filter((r) => r.method === 'POST');
  expect(posts.map((r) => r.path)).toEqual(['/api/meal-plan/shortages-to-shopping']);
  expect(posts[0].body).toMatchObject({ from: '2026-12-13', to: '2026-12-19' });
});

test('a 3-line manual recipe is sent unchanged', async ({ page }) => {
  const state = await setup(page);
  await navigateToView(page, 'recipes');
  await page.getByRole('button', { name: /add recipe|new recipe/i }).first().click();
  await page.getByPlaceholder(/recipe name|name/i).first().fill('Test dish');
  const text = 'Chop onions\nFry for 5 min\nServe';
  await page.locator('#instructions-new').fill(text);
  await page.getByRole('button', { name: /^save|add recipe$/i }).last().click();
  await expect.poll(() => state.requests.find((r) => r.path === '/api/recipe')).toBeTruthy();
  const body = state.requests.find((r) => r.path === '/api/recipe')!.body as { instructions: string };
  expect(body.instructions).toBe(text);
});
