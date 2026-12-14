import type { MealAvailabilityStatus } from '../api/types';

/** Whether a meal plan row points at a recipe (recipe_id / recipeId; blank, null, "null" = none). */
export function hasLinkedRecipe(meal: { recipe_id?: unknown; recipeId?: unknown }): boolean {
  const raw = meal.recipe_id ?? meal.recipeId;
  if (raw === null || raw === undefined) return false;
  const s = String(raw).trim();
  return s !== '' && s !== 'null' && s !== 'undefined' && s !== '0';
}

/**
 * i18n key (under `calendar.`) for the stock light tooltip. "No linked recipe" is only
 * claimed when the meal really has no recipe_id; a missing availability entry means it
 * hasn't loaded (or failed), and a linked meal the server couldn't evaluate is "unavailable".
 */
export function stockTitleKey(
  status: MealAvailabilityStatus | undefined,
  linked: boolean,
): 'stockOk' | 'stockShort' | 'stockUnknown' | 'stockChecking' | 'stockUnavailable' {
  if (status === 'ok') return 'stockOk';
  if (status === 'short') return 'stockShort';
  if (!linked) return 'stockUnknown';
  return status === undefined ? 'stockChecking' : 'stockUnavailable';
}
