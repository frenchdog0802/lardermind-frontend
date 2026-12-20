

export interface ApiResponse<T = unknown> {
    success: boolean;
    message?: string;
    /** Stable machine code from the API error catalog. */
    code?: string;
    requestId?: string;
    data?: T;
    statusCode?: number;
}
export type User = {
    id?: string;
    first_name: string;
    last_name: string;
    name: string;
    email: string;
    token?: string;
}

export interface UserSettings {
    name: string;
    language: string;
    measurement_unit: string;
}

export interface UserPreferences {
    id?: string;
    allergies: string[];
    dislikes: string[];
    likes: string[];
    dietaryRestrictions: string[];
    householdNotes: string;
    measurementUnit: 'metric' | 'imperial';
    notes: string;
}

export interface IngredientEntry {
    id: string;
    name: string;
    default_unit: string;
    unit_kind?: 'weight' | 'volume' | 'count';
    base_unit?: string;
    default_display_unit?: string;
    kind_locked?: boolean;
    image_url?: number;
}

export interface Folder {
    id: string;
    name: string;
    icon: string;
    /** Set for the seeded default folders; null for user-created ones. */
    system_key?: 'uncategorized' | 'favorites' | 'breakfast' | 'lunch' | 'dinner' | null;
}

export interface Recipe {
    id: string;
    folder_id: string;
    meal_name: string;
    instructions: string[];
    ingredients: {
        name: string;
        quantity: number;
        unit: string;
        ingredient_id?: string;
        unit_kind?: string;
        base_unit?: string;
        default_display_unit?: string;
        /** Vague amount text ("a pinch", "少許"); quantity is 0 and unit '' when set. */
        amount_note?: string;
    }[];
    image: {
        public_id: string;
        url: string;
    } | null;
    /** Servings the ingredient quantities are for (1..100). Absent/null when unknown or on older backends. */
    servings?: number | null;
    /** Per-serving nutrition ESTIMATE. Absent/null when none is stored (or older backend). */
    nutrition?: RecipeNutrition | null;
}

export interface RecipePhotoResult {
    recipe: Recipe;
    image: { url: string; public_id: string };
    cached: boolean;
    generated: boolean;
}

export interface RecipeNutrition {
    kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fiber_g?: number;
    sugar_g?: number;
    sodium_mg?: number;
    source?: 'llm' | 'user';
    /** Unix seconds. */
    updated_at?: number | null;
}

export type ShoppingListItem = {
    id: string;
    name: string;
    quantity: number;
    unit: string;
    checked: boolean;
    /** Optimistic concurrency token. Starts at 1; updates increment it. */
    version?: number;
    /** True when quantity has been merged into pantry via batch sync. */
    synced_to_pantry?: boolean;
    ingredient_id?: string;
    unit_kind?: string;
    base_unit?: string;
    default_display_unit?: string;
    /** Vague amount text; quantity is 0 and unit '' when set. */
    amount_note?: string;
};

export type SyncToPantryItemInput = {
    id: string;
    quantity?: number;
    unit?: string;
};

export type SyncToPantryResult = {
    synced: ShoppingListItem[];
    skipped: Array<{ id: string; reason: string }>;
};

export type UnsyncFromPantryResult = {
    unsynced: ShoppingListItem[];
    skipped: Array<{ id: string; reason: string }>;
};


export interface PantryItem {
    id: string;
    name: string;
    quantity: number;
    item_planned?: number;
    item_to_buy?: number;
    unit: string;
    ingredient_id?: string;
    unit_kind?: string;
    base_unit?: string;
    default_display_unit?: string;
}

export interface MealPlan {
    id: string;
    meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
    serving_date: string; // YYYY-MM-DD
    recipe_id: string;
    meal_name: string;
    image?: string | null;
    /** Recipe photo URL resolved server-side. Absent on older backends. */
    recipe_image_url?: string | null;
    status?: 'PLANNED' | 'PENDING_CONFIRM' | 'CONFIRMED' | 'SKIPPED';
}

export interface MealConfirmShortage {
    ingredient_id?: string;
    name: string;
    needed: number;
    available: number;
    unit: string;
    amount_note?: string | null;
    onShoppingList?: boolean;
    /** Server-computed render fields (backend round 11). */
    key?: string;
    displayName?: string;
    quantityLabel?: string;
    vague?: boolean;
}

export interface ConfirmMealPlanResult {
    mealPlan: MealPlan;
    shortages: MealConfirmShortage[];
    deducted: Array<{
        ingredient_id?: string;
        name: string;
        deducted: number;
        previous_quantity: number;
        new_quantity: number;
        unit: string;
    }>;
    alreadyConfirmed: boolean;
}

export type MealAvailabilityStatus = 'ok' | 'short' | 'unknown';

export interface MealAvailabilityEntry {
    meal_plan_id: string;
    serving_date: string;
    meal_name?: string;
    status: MealAvailabilityStatus;
    shortages: MealConfirmShortage[];
    /** Vague-only lines ("a pinch"); never missing. */
    toTaste?: MealConfirmShortage[];
}

export interface BannerItem {
    key: string;
    name: string;
    displayName: string;
    quantity: number | null;
    unit: string;
    quantityLabel: string;
    amount_note?: string;
    listed?: { name: string; quantity: number; unit: string };
    listedLabel?: string;
    firstDate: string;
    mealIds: string[];
}

export interface WeekBanner {
    need: BannerItem[];
    onList: BannerItem[];
    toTaste: BannerItem[];
    needCount: number;
    onListCount: number;
    toTasteCount: number;
}

export interface MealPlanAvailabilityResult {
    meals: MealAvailabilityEntry[];
    weekShortages: MealConfirmShortage[];
    banner?: WeekBanner;
    version?: string;
}

export interface ShortagesToShoppingResult {
    addedCount: number;
    items: unknown[];
    skipped: Array<{ name: string; reason: string; meal_name?: string }>;
    totalCount: number;
    availability: MealPlanAvailabilityResult;
}

export interface RecipeSuggestion {
    id: string;
    name: string;
    mealName?: string; // Compatible with Recipe.meal_name
    ingredients: {
        name: string;
        quantity: number;
        unit: string;
    }[];
    instructions: string[];
    cookTime?: number;
    difficulty?: string;
    image?: string;
    savedAt?: number;
    swaps?: Array<{
        original: string;
        alternative: string;
    }>;
    missingIngredient?: {
        name: string;
        quantity: number;
        unit: string;
    };
}