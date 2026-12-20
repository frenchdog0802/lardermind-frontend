import { api } from './client';
import { Recipe, RecipePhotoResult } from './types';

export const recipeApi = {
    // List all recipes, optionally filtered by query
    list: (q?: string) => api.get<Recipe[]>(q ? `/api/recipe?q=${encodeURIComponent(q)}` : '/api/recipe'),

    // Get a single recipe by ID
    get: (id: string | number) => api.get<Recipe>(`/api/recipe/${id}`),

    // Create a new recipe
    create: (data: Partial<Recipe>) => api.post<Recipe>('/api/recipe', data),

    // Update an existing recipe by ID
    update: (id: string | number, data: Partial<Recipe>) => api.put<Recipe>(`/api/recipe/${id}`, data),

    // Delete a recipe by ID
    delete: (id: string | number) => api.delete<void>(`/api/recipe/${id}`),

    // Pro-only: (re)estimate per-serving nutrition. Does not use the AI message quota.
    estimateNutrition: (id: string | number, servings?: number) =>
        api.post<Recipe>(`/api/recipe/${id}/nutrition`, servings ? { servings } : {}),

    // Generate (or, with force, regenerate) the recipe's photo. Daily-limited: 429 RECIPE_PHOTO_QUOTA_EXCEEDED.
    generatePhoto: (id: string | number, options?: { force?: boolean }) =>
        api.post<RecipePhotoResult>(`/api/recipe/${id}/photo`, options?.force ? { force: true } : {}),
};

/** Generate (or force-regenerate) a recipe photo. */
export const generateRecipePhoto = (recipeId: string, options?: { force?: boolean }) =>
    recipeApi.generatePhoto(recipeId, options);
