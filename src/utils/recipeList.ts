/** Helpers so recipe cards and folder / total counts always come from the same list. */
export interface RecipeRowLike {
  id?: string | null;
  folder_id?: string | null;
  meal_name?: string | null;
  ingredients?: Array<{ name?: string | null }> | null;
}

/**
 * Collapse duplicate rows (same non-empty id), e.g. an optimistic add followed by a refetch.
 * The first position is kept, the latest data wins. Rows without an id are left alone.
 */
export function dedupeRecipes<T extends RecipeRowLike>(list: T[]): T[] {
  const index = new Map<string, number>();
  const out: T[] = [];
  for (const r of list) {
    const id = r.id ? String(r.id) : '';
    if (!id) {
      out.push(r);
      continue;
    }
    const at = index.get(id);
    if (at === undefined) {
      index.set(id, out.length);
      out.push(r);
    } else {
      out[at] = r;
    }
  }
  return out;
}

/** Empty query matches everything (a recipe with no ingredients / title must not vanish). */
export function recipeMatchesQuery(recipe: RecipeRowLike, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    !!recipe.meal_name?.toLowerCase().includes(q) ||
    !!recipe.ingredients?.some(i => i.name?.toLowerCase().includes(q))
  );
}

export function countInFolder<T extends RecipeRowLike>(
  list: T[],
  folderId: string,
  folderOf: (r: T) => string,
): number {
  return dedupeRecipes(list).filter(r => folderOf(r) === folderId).length;
}

/**
 * Older accounts can hold two same-named default folders (a backend race on first load).
 * Keep the first of each duplicate name and alias the others' ids to it, so counts and
 * cards never split between two "Uncategorized" folders.
 */
export function mergeDuplicateFolders<F extends { id: string; name: string }>(
  folders: F[],
): { folders: F[]; alias: Record<string, string> } {
  const firstByName = new Map<string, F>();
  const alias: Record<string, string> = {};
  const out: F[] = [];
  for (const f of folders) {
    const key = f.name.trim().toLowerCase();
    const first = key === 'uncategorized' ? firstByName.get(key) : undefined;
    if (first) {
      alias[f.id] = first.id;
      continue;
    }
    if (key === 'uncategorized') firstByName.set(key, f);
    out.push(f);
  }
  return { folders: out, alias };
}
