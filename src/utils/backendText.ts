/**
 * The backend may still send English placeholder strings (session titles, SSE status
 * messages, approval notes). Map the known ones to i18n keys at display time so the UI
 * follows the user's language; anything unknown is shown unchanged.
 */
type T = (key: string) => string;

const norm = (s: string) => s.trim().replace(/[….]+$/u, '').replace(/\s+/g, ' ').toLowerCase();

const KEYS: Record<string, string> = {
  'new chat': 'nav.newChat',
  'approved kitchen updates': 'ai.sessionTitleApproved',
  'rejected kitchen updates': 'ai.sessionTitleRejected',
  'thinking about your meal': 'ai.statusThinking',
  '正在思考你的餐點': 'ai.statusThinking',
  'pensando en tu comida': 'ai.statusThinking',
  'je réfléchis à ton repas': 'ai.statusThinking',
  'denke über dein essen nach': 'ai.statusThinking',
  '食事について考えています': 'ai.statusThinking',
  'that approval was handled': 'ai.approvalResolved',
};

export function localizeBackendText(t: T, text: string | undefined | null): string {
  if (!text) return text ?? '';
  const key = KEYS[norm(text)];
  return key ? t(key) : text;
}

/** Default recipe folder created by the backend; shown in the UI language. */
export function localizeFolderName(t: T, name: string): string {
  return name.trim().toLowerCase() === 'uncategorized' ? t('recipes.uncategorized') : name;
}

const TOOL_STATUS_KEYS: Record<string, string> = {
  planMeals: 'ai.statusPlanning',
  addRecipeToMenu: 'ai.statusPlanning',
  listMealPlans: 'ai.statusPlanning',
  addItemsToShoppingList: 'ai.statusShopping',
  addMealPlanShortagesToShoppingList: 'ai.statusShopping',
  createRecipe: 'ai.statusSaveRecipe',
  updateRecipe: 'ai.statusSaveRecipe',
  listPantry: 'ai.statusPantryCheck',
  suggestMealsFromPantry: 'ai.statusPantryCheck',
  getMealPlanAvailability: 'ai.statusPantryCheck',
  addPantryItems: 'ai.statusPantryUpdate',
  updatePantryItems: 'ai.statusPantryUpdate',
  removePantryItems: 'ai.statusPantryUpdate',
  listMyRecipes: 'ai.statusRecipes',
  getRecipeDetails: 'ai.statusRecipes',
};

/**
 * Progress text for a streamed tool status. The backend words it in the *message* language;
 * the UI shows it in the *UI* language, keyed on the tool name.
 */
export function toolStatusText(t: T, tool: string | undefined, fallback?: string): string {
  const key = tool ? TOOL_STATUS_KEYS[tool] : undefined;
  return t(key ?? 'ai.statusDefault') || fallback || '';
}
