export interface MultiActionEntry {
  type?: string;
  data?: Record<string, unknown> | null;
  [key: string]: unknown;
}

export interface MultiActionLabel {
  key: string;
  params?: Record<string, string | number>;
}

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
const len = (v: unknown): number | undefined => (Array.isArray(v) ? v.length : undefined);

/** True number of actions: backend-provided actionCount, else the actions[] length. */
export function multiActionCount(card: { actionCount?: number; actions?: unknown[] } | undefined): number {
  return card?.actionCount ?? card?.actions?.length ?? 0;
}

/** i18n key + params describing one action of a multi_action card. */
export function describeAction(action: MultiActionEntry): MultiActionLabel {
  const data = (action.data && typeof action.data === 'object' ? action.data : {}) as Record<string, unknown>;
  switch (action.type) {
    case 'meal_plan_updated': {
      const count = num(data.mealsScheduled) ?? len(data.meals) ?? 1;
      return { key: 'ai.multiAction.mealsScheduled', params: { count } };
    }
    case 'shopping_list_updated': {
      const count = num(data.itemsAdded) ?? len(data.items) ?? 0;
      return { key: 'ai.multiAction.itemsAdded', params: { count } };
    }
    case 'recipe_created':
    case 'recipe_imported':
    case 'recipe_updated': {
      const nested = (data.recipe && typeof data.recipe === 'object' ? data.recipe : {}) as Record<string, unknown>;
      const name = str(data.recipeName) ?? str(nested.meal_name) ?? str(nested.name) ?? str(data.name);
      const suffix = action.type === 'recipe_updated' ? 'recipeUpdated' : 'recipeCreated';
      return name
        ? { key: `ai.multiAction.${suffix}`, params: { name } }
        : { key: `ai.multiAction.${suffix}Generic` };
    }
    case 'pantry_updated':
      return { key: 'ai.multiAction.pantryUpdated' };
    default:
      return { key: 'ai.multiAction.generic' };
  }
}
