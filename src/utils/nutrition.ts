import type { Recipe, RecipeNutrition } from '../api/types';

/** Server-side sanity range (per serving); anything outside is treated as absent. */
const MAX_KCAL = 3000;

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** Returns usable nutrition or null (older backend, null, or malformed) so the UI can hide itself. */
export function readNutrition(recipe: Pick<Recipe, 'nutrition'> | null | undefined): RecipeNutrition | null {
  const n = recipe?.nutrition;
  if (!n || typeof n !== 'object') return null;
  if (!isNum(n.kcal) || n.kcal > MAX_KCAL) return null;
  if (!isNum(n.protein_g) || !isNum(n.carbs_g) || !isNum(n.fat_g)) return null;
  return n;
}

/** "12" / "12.5" — drops a trailing ".0". */
export function formatGrams(v: number): string {
  return String(Math.round(v * 10) / 10);
}

export type NutritionFailure = 'pro_required' | 'signup_required' | 'rate_limited' | 'failed';

/** Maps an estimate response onto what the UI should do. */
export function classifyNutritionFailure(res: { code?: string; statusCode?: number }): NutritionFailure {
  if (res.code === 'pro_required') return 'pro_required';
  if (res.code === 'signup_required') return 'signup_required';
  if (res.code === 'rate_limited' || res.statusCode === 429) return 'rate_limited';
  return 'failed';
}
