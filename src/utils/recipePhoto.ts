export type RecipePhotoFailure = 'quota' | 'failed';

/** Maps a failed photo response onto the UI error kind. */
export function classifyPhotoFailure(res: { code?: string; statusCode?: number }): RecipePhotoFailure {
  if (res.code === 'RECIPE_PHOTO_QUOTA_EXCEEDED' || res.statusCode === 429) return 'quota';
  return 'failed';
}

/** i18n key for a photo failure. */
export function photoFailureKey(f: RecipePhotoFailure): string {
  return f === 'quota' ? 'recipes.photo.quotaExceeded' : 'recipes.photo.failed';
}

/** Best photo URL for a meal plan entry: explicit image, server-resolved URL, then the recipe's own. */
export function resolveMealThumb(
  item: { image?: string | null; recipe_image_url?: string | null },
  recipeImageUrl?: string | null,
): string | null {
  for (const c of [item.image, item.recipe_image_url, recipeImageUrl]) {
    if (typeof c === 'string' && c.trim()) return c.trim();
  }
  return null;
}

/** A recipe can only be photographed once it has a real (non-optimistic) id. */
export function canGeneratePhoto(recipe: { id?: string | null }): boolean {
  return Boolean(recipe.id) && !String(recipe.id).startsWith('tmp-');
}
