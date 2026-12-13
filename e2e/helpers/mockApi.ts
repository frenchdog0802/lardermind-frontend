import type { Page, Route } from '@playwright/test';

type Handler = (route: Route, url: URL) => Promise<boolean | void> | boolean | void;

export type MockState = {
  recipes: Record<string, unknown>[];
  mealplans: Record<string, unknown>[];
  shopping: Record<string, unknown>[];
  /** Body of GET /api/meal-plan/availability (backend shape incl. banner + version). */
  availability: unknown | (() => unknown);
  /** `availability` returned by POST /api/meal-plan/shortages-to-shopping. */
  afterAdd: unknown;
  folders: Record<string, unknown>[];
  requests: Array<{ method: string; path: string; body: unknown }>;
  /** Query strings seen on availability GETs. */
  availabilityQueries: string[];
};

export const json = (route: Route, data: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ success: true, data }) });

export const emptyBanner = { need: [], onList: [], toTaste: [], needCount: 0, onListCount: 0, toTasteCount: 0 };

/** Mock every /api/* call; unknown endpoints return an empty list. Records mutating requests. */
export async function mockApi(page: Page, state: Partial<MockState> = {}, extra?: Handler) {
  const s: MockState = {
    recipes: [],
    mealplans: [],
    shopping: [],
    availability: { meals: [], weekShortages: [], banner: emptyBanner, version: 'v0' },
    afterAdd: undefined,
    folders: [],
    requests: [],
    availabilityQueries: [],
    ...state,
  };
  await page.route(/^https?:\/\/[^/]+\/api\//, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const method = req.method();
    if (method !== 'GET') {
      let body: unknown = null;
      try { body = req.postDataJSON(); } catch { body = req.postData(); }
      s.requests.push({ method, path, body });
    }
    if (extra && (await extra(route, url)) === true) return;
    if (method === 'POST' && path === '/api/meal-plan/shortages-to-shopping') {
      return json(route, { addedCount: 3, items: [], skipped: [], totalCount: 3, availability: s.afterAdd });
    }
    if (method === 'POST' && path === '/api/recipe') {
      const body = req.postDataJSON() as Record<string, unknown>;
      const text = String(body.instructions ?? '');
      return json(route, { ...body, id: 'saved-1', instructions: text.split(/\r?\n/).filter(Boolean) });
    }
    if (method === 'PUT' && path.startsWith('/api/recipe/')) {
      const body = req.postDataJSON() as Record<string, unknown>;
      return json(route, { ...body, id: path.split('/').pop() });
    }
    if (method !== 'GET') return json(route, {});
    if (path === '/api/recipe') return json(route, s.recipes);
    if (path === '/api/meal-plan/availability') {
      s.availabilityQueries.push(url.search);
      return json(route, typeof s.availability === 'function' ? (s.availability as () => unknown)() : s.availability);
    }
    if (path === '/api/meal-plan') return json(route, s.mealplans);
    if (path === '/api/shopping-list') return json(route, s.shopping);
    if (path === '/api/folder') return json(route, s.folders);
    return json(route, []);
  });
  return s;
}
