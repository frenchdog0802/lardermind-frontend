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
  'that approval expired, so i did not make the changes': 'ai.approvalExpired',
  'that approval was interrupted before it finished. i did not run it again. check your kitchen and ask again if something is missing': 'ai.approvalInterrupted',
  'i did not make those changes': 'ai.changesRejected',
};

export function localizeBackendText(t: T, text: string | undefined | null): string {
  if (!text) return text ?? '';
  const key = KEYS[norm(text)];
  if (key) return t(key);
  // Stored placeholders can be embedded in a longer message ("…. That approval was handled.").
  let out = text;
  for (const [needle, k] of Object.entries(KEYS)) {
    if (!k.startsWith('ai.approval') && k !== 'ai.changesRejected') continue;
    const re = new RegExp(`${needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')}[….]*`, 'i');
    if (re.test(out)) out = out.replace(re, t(k));
  }
  return out;
}

/** Default recipe folder created by the backend; shown in the UI language. */
/**
 * Default folders carry a `system_key` and are shown as t('folders.<key>'); user-created
 * folders (`system_key: null`) are never translated. `undefined` = older backend: only the
 * seeded "Uncategorized" name is mapped.
 */
export function localizeFolderName(t: T, name: string, systemKey?: string | null): string {
  if (systemKey) return t(`folders.${systemKey}`);
  if (systemKey === undefined && name.trim().toLowerCase() === 'uncategorized') return t('recipes.uncategorized');
  return name;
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
