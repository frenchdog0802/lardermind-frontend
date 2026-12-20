import React, { memo, useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { splitInstructionSteps } from '../utils/recipeSteps';
import { useTranslation } from 'react-i18next';
import { ArrowLeftIcon, PlusIcon, TrashIcon, SearchIcon, EditIcon, XIcon, ImageIcon, FolderIcon, ChevronRightIcon, HomeIcon, MoreVerticalIcon, FolderPlusIcon, PencilIcon, AlertCircleIcon, HashIcon, StickyNoteIcon } from 'lucide-react';
import { usePantry } from '../contexts/pantryContext';
import { IngredientEntry, Folder, Recipe } from '../api/types';
import { ImageUploadApi } from '../api/ImageUploader';
import { finalizeIngredients, resolveAmount, toNoteRow, toQuantityRow } from '../utils/vagueAmount';
import { localizeFolderName } from '../utils/backendText';
import { countInFolder, dedupeRecipes, mergeDuplicateFolders, recipeMatchesQuery } from '../utils/recipeList';
import { Loading } from './Loading';
import { NutritionPanel } from './NutritionPanel';
import { RecipePhoto } from './RecipePhoto';
import { readNutrition } from '../utils/nutrition';
import { UnitSelect, QuantityLabel, preferredUnitForIngredient } from './UnitSelect';
import { DEFAULT_RECIPE_UNIT, withDisplayedUnits, fromBase, resolveIngredientUnits, resolveSelectedUnit, unitSelectOptions, type MeasurementSystem } from '../utils/units';
import { AppHeader } from './AppHeader';
import { hasEmptyIngredientName, searchIngredientNames } from '../utils/ingredientSearch';


interface RecipeManagerProps {
  onBack: () => void;
  onOpenMenu?: () => void;
  onAskAi?: (prompt: string) => void;
  selectedRecipeId?: string | null;
  onSelectedRecipeHandled?: () => void;
  /** Open the subscription screen (nutrition estimate is Pro-only). */
  onUpgrade?: () => void;
}

interface RecipeRowProps {
  recipe: Recipe;
  onPhotoUpdated: (recipe: Recipe) => void;
  onOpen: (recipe: Recipe) => void;
  onEdit: (recipe: Recipe) => void;
  onDelete: (recipeId: string) => void;
}

/** Memoised so typing in the search box only re-renders rows whose recipe changed. */
const RecipeRow = memo(function RecipeRow({ recipe, onOpen, onEdit, onDelete, onPhotoUpdated }: RecipeRowProps) {
  const { t } = useTranslation();
  const kcal = readNutrition(recipe)?.kcal ?? null;
  return (
    <li className="p-4">
      <div className="mb-3 cursor-pointer" onClick={() => onOpen(recipe)}>
        <RecipePhoto recipe={recipe} onUpdated={onPhotoUpdated} className="aspect-[16/10] w-full rounded-xl" />
      </div>
      <div className="flex justify-between">
        <div className="flex-1 cursor-pointer" onClick={() => onOpen(recipe)}>
          {/* Fixed: Added missing meal_name display */}
          <h3 className="font-medium text-ink mb-1">
            {recipe.meal_name}
          </h3>
          <p className="text-muted text-xs mt-1">
            {t('recipes.ingredientCount', { count: recipe.ingredients.length })}
            {kcal != null && (
              <span className="ml-2 inline-block rounded-full bg-sage/60 px-2 py-0.5 text-[11px] font-medium text-herb-deep" title={t('recipes.nutrition.chipTitle')}>
                {t('recipes.nutrition.chip', { kcal: Math.round(kcal) })}
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-col space-y-2">
          <button onClick={() => onEdit(recipe)} className="p-1.5 rounded-full hover:bg-sage/50 text-herb" aria-label={t('recipes.editAria')}>
            <EditIcon size={18} />
          </button>
          <button onClick={() => onDelete(recipe.id)} className="p-1.5 rounded-full hover:bg-sage/50 text-herb" aria-label={t('recipes.deleteAria')}>
            <TrashIcon size={18} />
          </button>
        </div>
      </div>
    </li>
  );
});

function UploadImageControl({
  uploading,
  error,
  onChange,
}: {
  uploading: boolean;
  error: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <label
        className={`bg-linen text-ink py-2 px-4 rounded-lg border border-line inline-flex items-center gap-2 transition-colors ${
          uploading ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:bg-sage/50'
        }`}
        aria-busy={uploading}
      >
        {uploading ? (
          <>
            <span className="animate-spin rounded-full h-4 w-4 border-2 border-line border-t-herb" aria-hidden="true" />
            <span>{t('recipes.uploadingImage')}</span>
          </>
        ) : (
          t('recipes.uploadImage')
        )}
        <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={onChange} />
      </label>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      ) : null}
    </>
  );
}

export function RecipeManager({
  onBack,
  onOpenMenu,
  onAskAi,
  selectedRecipeId,
  onSelectedRecipeHandled,
  onUpgrade,
}: RecipeManagerProps) {
  const { t } = useTranslation();
  const {
    recipes: storedRecipes,
    recipesLoading,
    addRecipe,
    updateRecipe,
    deleteRecipe,
    fetchAllRecipes,
    fetchAllFolders,
    addFolder,
    deleteFolder,
    updateFolder,
    folders: savedFolders,
    ingredients,
    fetchAllIngredients,
    userSettings,
  } = usePantry();
  const measurementSystem = (userSettings.measurement_unit === 'imperial' ? 'imperial' : 'metric') as MeasurementSystem;  const [searchQuery, setSearchQuery] = useState('');
  const [showAddRecipe, setShowAddRecipe] = useState(false);
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  // Folders state
  const [folders, setFolders] = useState<Folder[]>(savedFolders);
  const [currentFolder, setCurrentFolder] = useState<Folder | null>(null);
  const [showAddFolder, setShowAddFolder] = useState(false);
  const [folderAlias, setFolderAlias] = useState<Record<string, string>>({});
  const [newFolderName, setNewFolderName] = useState('');
  const [editingFolder, setEditingFolder] = useState<Folder | null>(null);
  const [showFolderActions, setShowFolderActions] = useState<string | null>(null);
  const [showDeleteFolderConfirmation, setShowDeleteFolderConfirmation] = useState(false);
  const [folderToDelete, setFolderToDelete] = useState<Folder | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>(storedRecipes);
  const [itemSearchQuery, setItemSearchQuery] = useState<string>('');
  const [activeItemIndex, setActiveItemIndex] = useState<number | null>(null);
  const [showIngredientDropdown, setShowIngredientDropdown] = useState(false);
  const ingredientDropdownRef = useRef<HTMLDivElement>(null);
  const [newRecipeError, setNewRecipeError] = useState<string>('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageUploadError, setImageUploadError] = useState('');
  const [newRecipe, setNewRecipe] = useState<Recipe>({
    id: '',
    meal_name: '',
    ingredients: [{
      name: '',
      quantity: 1,
      unit: DEFAULT_RECIPE_UNIT,
    }],
    image: null as any,
    folder_id: '' as string,
    instructions: [] as string[],
  });
  useEffect(() => {
    fetchAllRecipes();
    fetchAllFolders();
    fetchAllIngredients(null); // Fetch all ingredients initially to enable local filtering
  }, [fetchAllRecipes, fetchAllFolders, fetchAllIngredients]);

  useEffect(() => {
    setRecipes(storedRecipes);
  }, [storedRecipes]);

  useEffect(() => {
    const merged = mergeDuplicateFolders(savedFolders);
    setFolders(merged.folders);
    setFolderAlias(merged.alias);
  }, [savedFolders]);

  useEffect(() => {
    if (!selectedRecipeId || recipes.length === 0) {
      return;
    }
    const match = recipes.find(recipe => recipe.id === selectedRecipeId);
    if (match) {
      setSelectedRecipe(match);
      onSelectedRecipeHandled?.();
    }
  }, [selectedRecipeId, recipes, onSelectedRecipeHandled]);

  // Default folders are created/deduped by the backend on GET /api/folder.
  const uncategorizedFolderId =
    folders.find(folder => folder.name.toLowerCase() === 'uncategorized')?.id ?? '';

  const recipeFolderId = (recipe: Recipe) =>
    folderAlias[recipe.folder_id] ?? (recipe.folder_id || uncategorizedFolderId);

  const hasRecipeImage = (recipe: Recipe | null | undefined) =>
    Boolean(recipe?.image?.url);

  // While editing, `instructions` holds the raw textarea string (cast); the backend normalises it.
  const getInstructionsText = (recipe: Recipe) => {
    const raw = recipe.instructions as unknown;
    return typeof raw === 'string' ? raw : (recipe.instructions || []).join('\n');
  };

  const setInstructionsFromText = (text: string, target: 'selected' | 'new') => {
    // Raw text, unchanged: never split here or on save (the backend returns string[]).
    const instructions = text as unknown as string[];
    if (target === 'selected' && selectedRecipe) {
      setSelectedRecipe({ ...selectedRecipe, instructions });
    } else {
      setNewRecipe(prev => ({ ...prev, instructions }));
    }
  };

  const filteredRecipes = useMemo(() => {
    return dedupeRecipes(recipes).filter(recipe => {
      if (currentFolder && recipeFolderId(recipe) !== currentFolder.id) {
        return false;
      }
      return recipeMatchesQuery(recipe, searchQuery);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recipeFolderId is a pure helper
  }, [recipes, currentFolder, searchQuery, folderAlias, uncategorizedFolderId]);

  // Handle creating a new folder
  const handleCreateFolder = () => {
    if (!newFolderName.trim()) return;
    const newFolder: Folder = {
      id: `folder-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      name: newFolderName.trim(),
      icon: 'FolderIcon',
    };
    setFolders([...(folders ?? []), newFolder]);
    setNewFolderName('');
    setShowAddFolder(false);
    addFolder(newFolder);
  };
  // Handle updating a folder
  const handleUpdateFolder = () => {
    if (!editingFolder || !newFolderName.trim()) return;
    const updatedFolders = (folders ?? []).map(folder => folder.id === editingFolder.id ? {
      ...folder,
      name: newFolderName.trim()
    } : folder);
    setFolders(updatedFolders);
    setEditingFolder(null);
    setNewFolderName('');
    updateFolder({ ...editingFolder, name: newFolderName.trim() });
  };
  // Handle deleting a folder
  const handleDeleteFolder = () => {
    if (!folderToDelete) return;
    // Move all recipes in this folder to Uncategorized
    recipes.filter(recipe => recipeFolderId(recipe) === folderToDelete.id).forEach(recipe => {
      updateRecipe({
        ...recipe,
        folder_id: uncategorizedFolderId
      });
    });
    setRecipes(prev => prev.map(recipe => recipeFolderId(recipe) === folderToDelete.id ? {
      ...recipe,
      folder_id: uncategorizedFolderId
    } : recipe));
    // Remove the folder
    setFolders((folders ?? []).filter(folder => folder.id !== folderToDelete.id));
    setFolderToDelete(null);
    setShowDeleteFolderConfirmation(false);
    // If current folder is deleted, go back to folder list
    if (currentFolder && currentFolder.id === folderToDelete.id) {
      setCurrentFolder(null);
    }
    deleteFolder(folderToDelete.id);
  };

  const toEditRecipe = useCallback((recipe: Recipe): Recipe => ({
    ...recipe,
    ingredients: recipe.ingredients.map(item => {
      if (resolveAmount(item).vague) return toNoteRow(item);
      // Recipe rows store quantity in their own `unit`; show exactly that, never a
      // unit guessed from ingredient hints (which made every row default to "g").
      if (item.unit && item.unit.trim()) {
        return {
          ...item,
          unit: resolveSelectedUnit(item.unit, unitSelectOptions(undefined, measurementSystem, false)),
        };
      }
      const preferred = preferredUnitForIngredient(item, measurementSystem);
      const resolved = resolveIngredientUnits(item);
      const qty = Number(item.quantity) || 0;
      const displayQty = resolved.kind === 'count'
        ? qty
        : fromBase(qty, preferred.unit, resolved.kind);
      return {
        ...item,
        quantity: Math.round(displayQty * 1000) / 1000,
        unit: preferred.unit,
        unit_kind: resolved.kind,
      };
    }),
  }), [measurementSystem]);

  const handleSelectIngredient = (pantryItem: IngredientEntry, index: number) => {
    const preferred = preferredUnitForIngredient(pantryItem, measurementSystem);
    if (isEditing && selectedRecipe) {
      const updatedItems = [...selectedRecipe.ingredients];
      updatedItems[index] = {
        ...updatedItems[index],
        name: pantryItem.name,
        unit: preferred.unit,
        unit_kind: preferred.kind,
        base_unit: pantryItem.base_unit,
        default_display_unit: pantryItem.default_display_unit,
        ingredient_id: pantryItem.id || undefined,
      };
      setSelectedRecipe({
        ...selectedRecipe,
        ingredients: updatedItems
      });
    } else {
      const updatedItems = [...newRecipe.ingredients];
      updatedItems[index] = {
        ...updatedItems[index],
        name: pantryItem.name,
        unit: preferred.unit,
        unit_kind: preferred.kind,
        base_unit: pantryItem.base_unit,
        default_display_unit: pantryItem.default_display_unit,
        ingredient_id: pantryItem.id || undefined,
      };
      setNewRecipe({
        ...newRecipe,
        ingredients: updatedItems
      });
    }
    setShowIngredientDropdown(false);
    setActiveItemIndex(null);
    setItemSearchQuery('');
  };


  // Handle image upload
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file || uploadingImage) return;

    setUploadingImage(true);
    setImageUploadError('');
    try {
      // browser-image-compression is large; only load it when someone actually uploads.
      const { compressImage } = await import('../utils/imageHelper');
      const compressed = await compressImage(file);

      const res = await ImageUploadApi.upload(compressed);

      if (!res.success || !res.data) {
        console.error("Upload failed", res.message);
        setImageUploadError(t('recipes.uploadFailed'));
        return;
      }

      const image = {
        url: res.data.image_url, // R2 media URL from /api/upload/image
        public_id: res.data.public_id,
      };

      if (isEditing && selectedRecipe) {
        setSelectedRecipe(prev => (prev ? { ...prev, image } : prev));
      } else {
        setNewRecipe(prev => ({ ...prev, image }));
      }
    } catch (err) {
      console.error("Image upload error:", err);
      setImageUploadError(t('recipes.uploadFailed'));
    } finally {
      setUploadingImage(false);
      // allow re-selecting the same file after a failure
      input.value = '';
    }
  };

  // handle image removal
  const handleImageRemove = async (publicId: string) => {
    try {
      const res = await ImageUploadApi.delete(publicId);
      console.log("Image deletion response:", res);
      if (res.success) {
        if (isEditing && selectedRecipe) {
          setSelectedRecipe({
            ...selectedRecipe,
            image: null as any,
          });
        } else {
          setNewRecipe({
            ...newRecipe,
            image: null as any,
          });
        }
      }
    } catch (err) {
      console.error("Image deletion error:", err);
    }
  };

  // Update Recipe item
  const handleUpdateRecipeItem = (index: number, field: string, value: any) => {
    if (isEditing && selectedRecipe) {
      const updatedItems = [...selectedRecipe.ingredients];
      updatedItems[index] = {
        ...updatedItems[index],
        [field]: field === 'price' || field === 'quantity' ? parseFloat(value) || 0 : value
      };
      setSelectedRecipe({
        ...selectedRecipe,
        ingredients: updatedItems,
      });
    } else {
      const updatedItems = [...newRecipe.ingredients];
      updatedItems[index] = {
        ...updatedItems[index],
        [field]: field === 'quantity' ? parseFloat(value) || 0 : value
      };
      setNewRecipe({
        ...newRecipe,
        ingredients: updatedItems,
      });
    }
  };

  const handleToggleAmountMode = (index: number, toNote: boolean) => {
    const list = isEditing && selectedRecipe ? selectedRecipe.ingredients : newRecipe.ingredients;
    const updated = [...list];
    updated[index] = toNote ? toNoteRow(updated[index]) : toQuantityRow(updated[index], DEFAULT_RECIPE_UNIT);
    if (isEditing && selectedRecipe) setSelectedRecipe({ ...selectedRecipe, ingredients: updated });
    else setNewRecipe({ ...newRecipe, ingredients: updated });
  };

  const renderAmountFields = (item: Recipe['ingredients'][number], index: number, compact: boolean) => item.amount_note !== undefined ? (
    <>
      <input type="text" value={item.amount_note} onChange={e => handleUpdateRecipeItem(index, 'amount_note', e.target.value)} placeholder={t('recipes.amountNotePlaceholder')} aria-label={t('recipes.amountNote')} className={`${compact ? 'w-24 text-sm' : 'w-24'} p-2 border border-line rounded-lg`} />
      <button type="button" onClick={() => handleToggleAmountMode(index, false)} className="p-1 rounded-full hover:bg-sage/50 text-herb" title={t('recipes.useQuantity')} aria-label={t('recipes.useQuantity')}>
        <HashIcon size={16} />
      </button>
    </>
  ) : (
    <>
      <input type="number" min="0.1" step="any" value={item.quantity} onChange={e => handleUpdateRecipeItem(index, 'quantity', e.target.value)} className={`${compact ? 'w-14 text-sm' : 'w-14'} p-2 border border-line rounded-lg`} />
      <UnitSelect
        value={item.unit}
        onChange={unit => handleUpdateRecipeItem(index, 'unit', unit)}
        measurementSystem={measurementSystem}
        className={`${compact ? 'w-16 text-sm' : 'w-[4.5rem]'} p-2 border border-line rounded-lg bg-surface`}
      />
      <button type="button" onClick={() => handleToggleAmountMode(index, true)} className="p-1 rounded-full hover:bg-sage/50 text-muted" title={t('recipes.useAmountNote')} aria-label={t('recipes.useAmountNote')}>
        <StickyNoteIcon size={16} />
      </button>
    </>
  );

  // Add a new item to the Recipe
  const handleAddRecipeItem = () => {
    if (isEditing && selectedRecipe) {
      setSelectedRecipe({
        ...selectedRecipe,
        ingredients: [...selectedRecipe.ingredients, {
          name: '',
          quantity: 1,
          unit: DEFAULT_RECIPE_UNIT
        }]
      });
    } else {
      setNewRecipe({
        ...newRecipe,
        ingredients: [...newRecipe.ingredients, {
          name: '',
          quantity: 1,
          unit: DEFAULT_RECIPE_UNIT
        }]
      });
    }
  };


  // Remove recipe item
  const handleRemoveRecipeItem = (index: number) => {
    if (isEditing && selectedRecipe) {
      const updatedIngredients = selectedRecipe.ingredients.filter((_, i) => i !== index);
      setSelectedRecipe({
        ...selectedRecipe,
        ingredients: updatedIngredients,
      });
    } else {
      const updatedIngredients = newRecipe.ingredients.filter((_, i) => i !== index);
      setNewRecipe({
        ...newRecipe,
        ingredients: updatedIngredients,
      });
    }
  };

  // Save recipe
  const handleSaveRecipe = () => {
    if (isEditing && selectedRecipe) {
      if (selectedRecipe.ingredients.some(ingredient => !ingredient.name.trim())) {
        setNewRecipeError(t('recipes.ingredientNamesEmpty'));
        return;
      }
      const cleanedRecipe = { ...selectedRecipe, ingredients: withDisplayedUnits(finalizeIngredients(selectedRecipe.ingredients, DEFAULT_RECIPE_UNIT)), instructions: selectedRecipe.instructions };
      updateRecipe(cleanedRecipe);
      setRecipes(prev => prev.map(r => r.id === cleanedRecipe.id ? { ...cleanedRecipe, instructions: splitInstructionSteps(cleanedRecipe.instructions) } : r));
      setSelectedRecipe(null);
      setIsEditing(false);
    } else {
      if (newRecipe.ingredients.some(ingredient => !ingredient.name.trim())) {
        setNewRecipeError(t('recipes.ingredientNamesEmpty'));
        return;
      }
      // Skip pantry availability validation per request
      const recipeToAdd = {
        ...newRecipe,
        ingredients: withDisplayedUnits(finalizeIngredients(newRecipe.ingredients, DEFAULT_RECIPE_UNIT)),
        instructions: newRecipe.instructions,
        folder_id: newRecipe.folder_id || (currentFolder ? currentFolder.id : uncategorizedFolderId)
      };
      // addRecipe appends optimistically in the shared store; the effect above mirrors it here.
      addRecipe(recipeToAdd);
      setNewRecipe({
        id: '',
        meal_name: '',
        ingredients: [],
        image: null,
        folder_id: currentFolder ? currentFolder.id : uncategorizedFolderId,
        instructions: [] as string[],
      });
      setNewRecipeError('');
      setShowAddRecipe(false);
    }
  };

  const handleDeleteRecipe = useCallback((recipeId: string) => {
    setRecipes(prev => prev.filter(r => r.id !== recipeId));
    deleteRecipe(recipeId);
  }, [deleteRecipe]);
  const handlePhotoUpdated = useCallback((updated: Recipe) => {
    setRecipes(prev => prev.map(r => r.id === updated.id ? { ...r, image: updated.image } : r));
    setSelectedRecipe(prev => prev && prev.id === updated.id ? { ...prev, image: updated.image } : prev);
    void fetchAllRecipes({ force: true });
  }, [fetchAllRecipes]);

  const handleOpenRecipe = useCallback((recipe: Recipe) => {
    setSelectedRecipe(recipe);
    setIsEditing(false);
  }, []);
  const handleEditRecipe = useCallback((recipe: Recipe) => {
    setSelectedRecipe(toEditRecipe(recipe));
    setIsEditing(true);
  }, [toEditRecipe]);

  const getFilteredPantryItems = (query: string) => {
    // Removed fetchAllIngredients call to prevent infinite loop; filter locally after initial fetch
    // Case / plural tolerant, with a built-in common-ingredient list so "Egg" always suggests.
    return searchIngredientNames(query, ingredients, 10) as IngredientEntry[];
  };

  // Re-validate as the user edits: once every ingredient has a name the error goes away
  // and Save works again (it used to stay stuck after the field was fixed).
  useEffect(() => {
    if (!newRecipeError) return;
    const list = isEditing && selectedRecipe ? selectedRecipe.ingredients : newRecipe.ingredients;
    if (!hasEmptyIngredientName(list)) setNewRecipeError('');
  }, [newRecipeError, isEditing, selectedRecipe, newRecipe.ingredients]);

  // Handle starting to add a recipe from a folder
  const handleAddRecipeInFolder = (folder: Folder) => {
    setNewRecipe({
      ...newRecipe,
      folder_id: folder.id
    });
    setShowAddRecipe(true);
  };

  const handleNavigateBack = () => {
    if (showAddRecipe) {
      setShowAddRecipe(false);
      return;
    }
    if (selectedRecipe) {
      setSelectedRecipe(null);
      setIsEditing(false);
      return;
    }
    if (currentFolder) {
      setCurrentFolder(null);
      return;
    }
    onBack();
  };

  return <div className="flex flex-col w-full min-h-screen bg-linen">
    <AppHeader
      title={t('recipes.title')}
      onOpenMenu={currentFolder || selectedRecipe || showAddRecipe ? undefined : onOpenMenu}
      showBack={Boolean(currentFolder || selectedRecipe || showAddRecipe)}
      onBack={handleNavigateBack}
    />
    <div className="flex-1 overflow-y-auto">
      {/* Main Content */}
      <main className="flex-1 max-w-6xl mx-auto w-full px-6 lg:px-8 py-6">
        {!showAddRecipe && !selectedRecipe && recipesLoading && recipes.length === 0 ? <Loading compact /> : !showAddRecipe && !selectedRecipe ? <>
          {/* Breadcrumb Navigation */}
          <div className="flex items-center mb-4 text-sm gap-1">
            {currentFolder && (
              <button
                type="button"
                onClick={() => setCurrentFolder(null)}
                className="p-1.5 mr-1 rounded-lg text-muted hover:text-ink hover:bg-sage/50"
                aria-label={t('recipes.backToCategories')}
              >
                <ArrowLeftIcon size={16} />
              </button>
            )}
            <button type="button" onClick={() => setCurrentFolder(null)} className="flex items-center text-muted hover:text-ink">
              <HomeIcon size={16} className="mr-1" />
              <span>{t('recipes.categories')}</span>
            </button>
            {currentFolder && <>
              <ChevronRightIcon size={16} className="mx-2 text-muted" />
              <span className="text-ink font-medium">
                {localizeFolderName(t, currentFolder.name, currentFolder.system_key)}
              </span>
            </>}
          </div>
          {/* Folder View */}
          {!currentFolder ? <div>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-ink">
                {t('recipes.recipeCategories')}
              </h2>
              <button onClick={() => {
                setNewFolderName('');
                setShowAddFolder(true);
              }} className="flex items-center text-sm bg-sage/50 text-herb px-3 py-1.5 rounded-lg border border-line hover:bg-sage transition-colors">
                <FolderPlusIcon size={16} className="mr-1" />
                {t('recipes.newCategory')}
              </button>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-6">
              {(folders ?? []).map(folder => <div key={folder.id} className="relative bg-surface rounded-xl border border-line shadow-sm  hover:shadow-md transition-shadow">
                <div className="p-4 cursor-pointer" onClick={() => setCurrentFolder(folder)}>
                  <div className="flex items-center mb-2">
                    <FolderIcon size={20} className="text-amber-500 mr-2" />
                    <h3 className="font-medium text-ink">
                      {localizeFolderName(t, folder.name, folder.system_key)}
                    </h3>
                  </div>
                  <p className="text-sm text-muted">
                    {t('recipes.recipeCount', { count: countInFolder(recipes, folder.id, recipeFolderId) })}
                  </p>
                </div>
                {/* Folder actions */}
                <div className="absolute top-2 right-2">
                  <button onClick={e => {
                    e.stopPropagation();
                    setShowFolderActions(showFolderActions === folder.id ? null : folder.id);
                  }} className="p-1 rounded-full hover:bg-sage/50">
                    <MoreVerticalIcon size={16} className="text-muted" />
                  </button>
                  {showFolderActions === folder.id && <div className="absolute right-0 mt-1 w-36 bg-surface rounded-lg shadow-lg border border-line z-10">
                    <button onClick={e => {
                      e.stopPropagation();
                      setEditingFolder(folder);
                      setNewFolderName(folder.name);
                      setShowFolderActions(null);
                    }} className="w-full text-left px-4 py-2 text-sm text-ink hover:bg-linen flex items-center" disabled={folder.name.toLowerCase() === 'uncategorized'}>
                      <PencilIcon size={14} className="mr-2" />
                      {t('common.rename')}
                    </button>
                    <button onClick={e => {
                      e.stopPropagation();
                      handleAddRecipeInFolder(folder);
                      setShowFolderActions(null);
                    }} className="w-full text-left px-4 py-2 text-sm text-ink hover:bg-linen flex items-center">
                      <PlusIcon size={14} className="mr-2" />
                      {t('recipes.addRecipe')}
                    </button>
                    {folder.name.toLowerCase() !== 'uncategorized' && <button onClick={e => {
                      e.stopPropagation();
                      setFolderToDelete(folder);
                      setShowDeleteFolderConfirmation(true);
                      setShowFolderActions(null);
                    }} className="w-full text-left px-4 py-2 text-sm text-herb hover:bg-sage/50 flex items-center">
                      <TrashIcon size={14} className="mr-2" />
                      {t('common.delete')}
                    </button>}
                  </div>}
                </div>
                {/* Quick add recipe button */}
                <div className="absolute bottom-2 right-2">
                  <button onClick={e => {
                    e.stopPropagation();
                    handleAddRecipeInFolder(folder);
                  }} className="p-1 rounded-full bg-sage/50 hover:bg-sage text-herb" aria-label={t('recipes.addRecipeAria')}>
                    <PlusIcon size={16} />
                  </button>
                </div>
              </div>)}
            </div>
          </div> : <>
            {/* Search Bar */}
            <div className="relative mb-6">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <SearchIcon size={18} className="text-muted" />
              </div>
              <input type="text" placeholder={t('recipes.searchPlaceholder')} value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="w-full pl-10 pr-4 py-3 rounded-xl border border-line focus:outline-none focus:ring-2 focus:ring-herb/30 focus:border-transparent" />
            </div>
            {/* Add New Recipe Button */}
            <button onClick={() => {
              setNewRecipe({
                ...newRecipe,
                folder_id: currentFolder.id
              });
              setShowAddRecipe(true);
            }} className="w-full flex items-center justify-center gap-2 bg-surface border border-line hover:bg-linen text-ink font-medium py-3 px-4 rounded-xl mb-6 shadow-sm transition-colors">
              <PlusIcon size={18} />
              <span>{t('recipes.addRecipe')}</span>
            </button>
            {/* Recipes List */}
            <div className="bg-surface rounded-xl shadow-sm border border-line overflow-hidden">
              {filteredRecipes.length === 0 ? <div className="p-6 text-center">
                <p className="text-muted">{t('recipes.empty')}</p>
                {searchQuery ? (
                  <p className="text-muted text-sm mt-1">
                    {t('common.tryDifferentSearch')}
                  </p>
                ) : onAskAi ? (
                  <button
                    type="button"
                    onClick={() => onAskAi(t('ai.emptyPrompts.pasteList'))}
                    className="mt-3 text-sm font-medium text-herb hover:underline"
                  >
                    {t('recipes.emptyAskAi')}
                  </button>
                ) : null}
              </div> : <ul className="divide-y divide-line">
                {filteredRecipes.map(recipe => <RecipeRow
                  key={recipe.id}
                  recipe={recipe}
                  onPhotoUpdated={handlePhotoUpdated}
                  onOpen={handleOpenRecipe}
                  onEdit={handleEditRecipe}
                  onDelete={handleDeleteRecipe}
                />)}
              </ul>}
            </div>
          </>}
        </> : selectedRecipe ?
          // Recipe Detail View
          <div className="bg-surface rounded-xl shadow-sm border border-line overflow-hidden mb-6">
            <div className="p-4 border-b border-line bg-linen flex justify-between items-center">
              <h2 className="font-semibold text-ink">
                {isEditing ? t('recipes.editRecipe') : t('recipes.recipeDetails')}
              </h2>
              <button onClick={() => {
                setSelectedRecipe(null);
                setIsEditing(false);
              }} className="p-1 rounded-full hover:bg-sage/60" aria-label={t('common.close')}>
                <XIcon size={18} className="text-muted" />
              </button>
            </div>
            <div className="p-6">
              {isEditing ?
                // Edit Recipe Form
                <div className="space-y-4">
                  <div>
                    <label htmlFor="meal-name-edit" className="block text-ink mb-2">
                      {t('recipes.mealName')}
                    </label>
                    <input
                      id="meal-name-edit"
                      type="text"
                      value={selectedRecipe.meal_name}
                      onChange={e => setSelectedRecipe({ ...selectedRecipe, meal_name: e.target.value })}
                      placeholder={t('recipes.mealNamePlaceholder')}
                      className="w-full p-3 border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-herb/30 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label htmlFor="folder-edit" className="block text-ink mb-2">
                      {t('recipes.folder')}
                    </label>
                    <select
                      id="folder-edit"
                      value={recipeFolderId(selectedRecipe)}
                      onChange={e => setSelectedRecipe({ ...selectedRecipe, folder_id: e.target.value })}
                      className="w-full p-3 border border-line rounded-xl bg-surface focus:outline-none focus:ring-2 focus:ring-herb/30 focus:border-transparent"
                    >
                      {(folders ?? []).map(folder => (
                        <option key={folder.id} value={folder.id}>{localizeFolderName(t, folder.name, folder.system_key)}</option>
                      ))}
                    </select>
                  </div>
                  {/* Recipe Image */}
                  <div>
                    <label className="block text-ink text-sm font-medium mb-1">
                      Meal Photo{' '}
                      (optional)
                    </label>
                    {!hasRecipeImage(selectedRecipe) ? <div className="border-2 border-dashed border-line rounded-xl p-6 text-center">
                      <ImageIcon size={24} className="mx-auto text-muted mb-2" />
                      <p className="text-muted mb-2">
                        {t('recipes.mealPhotoAdd')}
                      </p>
                      <UploadImageControl uploading={uploadingImage} error={imageUploadError} onChange={handleImageUpload} />
                    </div> : <div className="relative rounded-xl overflow-hidden h-40">
                      <img src={selectedRecipe.image!.url} alt={t('recipes.mealAlt')} width={640} height={160} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                      <button onClick={() => handleImageRemove(selectedRecipe.image!.public_id)} className="absolute top-2 right-2 bg-surface/80 p-1 rounded-full hover:bg-surface text-herb" aria-label={t('recipes.removeImage')}>
                        <XIcon size={20} />
                      </button>
                    </div>}
                  </div>
                  {/* Instructions / Steps */}
                  <div>
                    <label htmlFor="instructions-edit" className="block text-ink text-sm font-medium mb-1">
                      {t('recipes.instructionsSteps')}
                    </label>
                    <textarea
                      id="instructions-edit"
                      value={getInstructionsText(selectedRecipe)}
                      onChange={e => setInstructionsFromText(e.target.value, 'selected')}
                      placeholder={t('recipes.stepsPlaceholder')}
                      rows={6}
                      className="w-full p-3 border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-herb/30 focus:border-transparent resize-y"
                    />
                  </div>
                  {/* Servings (quantities below are for this many servings) */}
                  <div>
                    <label htmlFor="servings-edit" className="block text-ink text-sm font-medium mb-1">
                      {t('recipes.nutrition.servings')}
                    </label>
                    <input
                      id="servings-edit"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={100}
                      step={1}
                      value={selectedRecipe.servings ?? ''}
                      onChange={e => {
                        const n = Math.round(Number(e.target.value));
                        setSelectedRecipe({ ...selectedRecipe, servings: e.target.value === '' || !Number.isFinite(n) ? null : Math.min(100, Math.max(1, n)) });
                      }}
                      className="w-28 p-3 border border-line rounded-xl bg-surface focus:outline-none focus:ring-2 focus:ring-herb/30 focus:border-transparent"
                    />
                  </div>
                  {/* Items List */}
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label className="block text-ink text-sm font-medium">
                        {t('recipes.ingredients')}
                      </label>
                      <button onClick={handleAddRecipeItem} className="text-sm flex items-center text-herb hover:text-herb-deep">
                        <PlusIcon size={16} className="mr-1" />
                        {t('recipes.addIngredient')}
                      </button>
                    </div>
                    {selectedRecipe.ingredients.map((item: any, index: number) => <div key={index} className="mb-2"><div className="flex gap-1.5 items-center">
                      <div className={`flex-1 min-w-0 relative`} ref={activeItemIndex === index ? ingredientDropdownRef : null}>
                        <div className="relative">
                          <input type="text" value={item.name} onChange={e => {
                            handleUpdateRecipeItem(index, 'name', e.target.value);
                            setItemSearchQuery(e.target.value);
                            setActiveItemIndex(index);
                            setShowIngredientDropdown(true);
                          }} onFocus={() => {
                            setActiveItemIndex(index);
                            setShowIngredientDropdown(true);
                            setItemSearchQuery(item.name);
                          }} onBlur={() => setShowIngredientDropdown(false)} onKeyDown={e => { if (e.key === 'Escape') setShowIngredientDropdown(false); }} placeholder={t('recipes.searchIngredient')} className="w-full p-2 pr-8 text-sm border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-herb/30" />
                          <SearchIcon size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                        </div>

                      </div>

                      {renderAmountFields(item, index, false)}
                      <button onClick={() => handleRemoveRecipeItem(index)} className="p-1 rounded-full hover:bg-sage/50 text-herb">
                        <TrashIcon size={16} />
                      </button>
                    </div>
                    {/* Suggestions: in normal flow (not absolute) so they push the next rows down instead of covering them */}
                    {showIngredientDropdown && activeItemIndex === index && <div role="listbox" data-testid="ingredient-suggestions" className="mt-1 bg-surface border border-line rounded-lg shadow-sm max-h-48 overflow-y-auto empty:hidden">
                          {getFilteredPantryItems(itemSearchQuery).length > 0 ? getFilteredPantryItems(itemSearchQuery).map(pantryItem => <button key={pantryItem.id || pantryItem.name} type="button" onMouseDown={e => {
                            e.preventDefault();
                            handleSelectIngredient(pantryItem, index);
                          }} className="w-full text-left px-3 py-2 hover:bg-sage/50 transition-colors text-sm border-b border-line last:border-b-0">
                            <div className="font-medium text-ink capitalize">
                              {pantryItem.name}
                            </div>
                            <div className="text-xs text-muted">
                              {pantryItem.default_display_unit || pantryItem.default_unit}
                            </div>
                          </button>) : null}
                        </div>}
                    </div>)}
                  </div>
                  {newRecipeError && <p className="text-herb text-sm" role="alert">{newRecipeError}</p>}
                  <div className="flex gap-2 pt-4">
                    <button onClick={() => {
                      setSelectedRecipe(null);
                      setIsEditing(false);
                      setNewRecipeError('');
                    }} className="w-1/2 bg-sage/40 text-ink py-2 rounded-lg">
                      {t('common.cancel')}
                    </button>
                    <button onClick={handleSaveRecipe} className="w-1/2 bg-herb text-white py-2 rounded-lg">
                      {t('common.save')}
                    </button>
                  </div>
                </div> :
                // View Recipe Details
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <div>
                      <h3 className="font-bold text-xl text-ink">
                        {selectedRecipe.meal_name}
                      </h3>
                      <p className="text-sm text-muted mt-1">
                        {t('recipes.folder')}: {(() => { const f = (folders ?? []).find(f => f.id === recipeFolderId(selectedRecipe)); return f ? localizeFolderName(t, f.name, f.system_key) : '—'; })()}
                      </p>
                    </div>
                  </div>
                  <RecipePhoto recipe={selectedRecipe} variant="detail" onUpdated={handlePhotoUpdated} className="aspect-[16/9] max-h-72 w-full rounded-xl my-4" />
                  <div className="border-t border-b border-line py-4">
                    <h4 className="font-medium text-ink mb-2">
                      {t('recipes.ingredients')}
                    </h4>
                    <ul className="space-y-2">
                      {selectedRecipe.ingredients.map((item, index) => <li key={index} className="flex justify-between">
                        <div>
                          <span className="text-ink capitalize">{resolveAmount(item).name}</span>
                          {resolveAmount(item).note ? <span className="text-muted text-sm ml-2">{resolveAmount(item).note}</span> : null}
                          {!resolveAmount(item).vague && Number(item.quantity) > 0 && (
                          <QuantityLabel
                            className="text-muted text-sm ml-2"
                            quantity={Number(item.quantity)}
                            unit={item.unit}
                            unitKind={item.unit_kind}
                            baseUnit={item.base_unit}
                            defaultDisplayUnit={item.default_display_unit}
                            measurementSystem={measurementSystem}
                          />
                          )}
                        </div>
                      </li>)}
                    </ul>
                  </div>
                  <NutritionPanel
                    recipe={selectedRecipe}
                    onUpgrade={onUpgrade}
                    onUpdated={updated => {
                      setSelectedRecipe(updated);
                      setRecipes(prev => prev.map(r => r.id === updated.id ? updated : r));
                      void fetchAllRecipes({ force: true });
                    }}
                  />
                  {splitInstructionSteps(selectedRecipe.instructions).length > 0 && (
                    <div className="border-b border-line pb-4">
                      <h4 className="font-medium text-ink mb-2">
                        {t('recipes.instructions')}
                      </h4>
                      <ol className="space-y-3">
                        {splitInstructionSteps(selectedRecipe.instructions).map((step, index) => (
                          <li key={index} className="flex">
                            <div className="bg-sage rounded-full w-6 h-6 flex items-center justify-center text-herb-deep font-medium mr-3 flex-shrink-0 mt-0.5 text-sm">
                              {index + 1}
                            </div>
                            <p className="text-ink">{step}</p>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                  <div className="flex gap-2 pt-4">
                    <button onClick={() => {
                      if (!selectedRecipe) return;
                      setSelectedRecipe(toEditRecipe(selectedRecipe));
                      setIsEditing(true);
                    }} className="w-full bg-sage/50 text-herb border border-blue-100 py-2 rounded-lg flex items-center justify-center">
                      <EditIcon size={16} className="mr-1" />
                      {t('recipes.editRecipe')}
                    </button>
                  </div>
                </div>}
            </div>
          </div> :
          // Add New Recipe Form
          <div className="bg-surface rounded-xl shadow-sm border border-line overflow-hidden mb-6">
            <div className="p-4 border-b border-line bg-linen flex justify-between items-center">
              <h2 className="font-semibold text-ink">{t('recipes.addRecipe')}</h2>
              <button onClick={() => setShowAddRecipe(false)} className="p-1 rounded-full hover:bg-sage/60" aria-label={t('common.close')}>
                <XIcon size={18} className="text-muted" />
              </button>
            </div>
            <div className="p-6">
              <div className="space-y-4">
                <div>
                  <label htmlFor="meal-name" className="block text-ink mb-2">
                    {t('recipes.mealName')}
                  </label>
                  <input type="text" id="meal-name" value={newRecipe.meal_name} onChange={e => setNewRecipe({ ...newRecipe, meal_name: e.target.value })} placeholder={t('recipes.mealNamePlaceholder')} className="w-full p-3 border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-herb/30 focus:border-transparent" />
                </div>
                <div>
                  <label htmlFor="folder-new" className="block text-ink mb-2">
                    {t('recipes.folder')}
                  </label>
                  <select
                    id="folder-new"
                    value={newRecipe.folder_id || uncategorizedFolderId}
                    onChange={e => setNewRecipe({ ...newRecipe, folder_id: e.target.value })}
                    className="w-full p-3 border border-line rounded-xl bg-surface focus:outline-none focus:ring-2 focus:ring-herb/30 focus:border-transparent"
                  >
                    {(folders ?? []).map(folder => (
                      <option key={folder.id} value={folder.id}>{localizeFolderName(t, folder.name, folder.system_key)}</option>
                    ))}
                  </select>
                </div>
                {/* Image Upload Section */}
                <div>
                  <label className="block text-ink mb-2">
                    {t('recipes.recipeImageOptional')}
                  </label>
                  {!hasRecipeImage(newRecipe) ? (
                    <div className="border-2 border-dashed border-line rounded-xl p-6 text-center">
                      <ImageIcon size={32} className="mx-auto text-muted mb-2" />
                      <p className="text-muted mb-2">{t('recipes.addPhoto')}</p>
                      <UploadImageControl uploading={uploadingImage} error={imageUploadError} onChange={handleImageUpload} />
                    </div>
                  ) : (
                    <div className="relative rounded-xl overflow-hidden aspect-[4/3]">
                      <img
                        src={newRecipe.image!.url}
                        alt={t('recipes.recipePhotoAlt')}
                        width={640}
                        height={480}
                        className="w-full h-full object-cover"
                        loading="lazy"
                        decoding="async"
                      />

                      <button
                        onClick={() => handleImageRemove(newRecipe.image!.public_id)}
                        className="absolute top-2 right-2 bg-surface/80 p-1 rounded-full hover:bg-surface text-herb"
                        aria-label={t('recipes.removeImage')}
                      >
                        <XIcon size={20} />
                      </button>
                    </div>
                  )}
                </div>
                {/* Instructions / Steps */}
                <div>
                  <label htmlFor="instructions-new" className="block text-ink mb-2">
                    {t('recipes.instructionsSteps')}
                  </label>
                  <textarea
                    id="instructions-new"
                    value={getInstructionsText(newRecipe)}
                    onChange={e => setInstructionsFromText(e.target.value, 'new')}
                    placeholder={t('recipes.stepsPlaceholder')}
                    rows={5}
                    className="w-full p-3 border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-herb/30 focus:border-transparent resize-y"
                  />
                </div>
                {/* Items List */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="block text-ink text-sm font-medium">
                      {t('recipes.items')}
                    </label>
                    <button onClick={handleAddRecipeItem} className="text-sm flex items-center text-herb hover:text-herb-deep">
                      <PlusIcon size={16} className="mr-1" />
                      {t('recipes.addItem')}
                    </button>
                  </div>
                  {newRecipe.ingredients.map((item, index) => <div key={index} className="mb-2"><div className="flex gap-2 items-center">
                    {/* Searchable Ingredient Input */}
                    <div className={`flex-1 min-w-0 relative`} ref={activeItemIndex === index ? ingredientDropdownRef : null}>
                      <div className="relative">
                        <input type="text" value={item.name} onChange={e => {
                          handleUpdateRecipeItem(index, 'name', e.target.value);
                          setItemSearchQuery(e.target.value);
                          setActiveItemIndex(index);
                          setShowIngredientDropdown(true);
                        }} onFocus={() => {
                          setActiveItemIndex(index);
                          setShowIngredientDropdown(true);
                          setItemSearchQuery(item.name);
                        }} onBlur={() => setShowIngredientDropdown(false)} onKeyDown={e => { if (e.key === 'Escape') setShowIngredientDropdown(false); }} placeholder={t('recipes.searchItem')} className="w-full p-2 pr-8 text-sm border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-herb/30" />
                        <SearchIcon size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                      </div>

                    </div>

                    {renderAmountFields(item, index, true)}
                    <button onClick={() => handleRemoveRecipeItem(index)} className="p-1 rounded-full hover:bg-sage/50 text-herb" aria-label={`Remove ${item.name || 'item'}`}>
                      <TrashIcon size={16} />
                      <span className="sr-only">Remove {item.name || 'item'}</span>
                    </button>
                  </div>
                    {/* Suggestions: in normal flow (not absolute) so they push the next rows down instead of covering them */}
                    {showIngredientDropdown && activeItemIndex === index && <div role="listbox" data-testid="ingredient-suggestions" className="mt-1 bg-surface border border-line rounded-lg shadow-sm max-h-48 overflow-y-auto empty:hidden">
                        {getFilteredPantryItems(itemSearchQuery).length > 0 ? getFilteredPantryItems(itemSearchQuery).map(pantryItem => <button key={pantryItem.id || pantryItem.name} type="button" onMouseDown={e => {
                          e.preventDefault();
                          handleSelectIngredient(pantryItem, index);
                        }} className="w-full text-left px-3 py-2 hover:bg-sage/50 transition-colors text-sm border-b border-line last:border-b-0">
                          <div className="font-medium text-ink capitalize">
                            {pantryItem.name}
                          </div>
                          <div className="text-xs text-muted">
                            {pantryItem.default_display_unit || pantryItem.default_unit}
                          </div>
                        </button>) : null}
                      </div>}
                  </div>)}
                </div>
                {newRecipeError && <p className="text-herb text-sm mb-2" role="alert">{newRecipeError}</p>}
                <button onClick={handleSaveRecipe} disabled={!newRecipe.meal_name.trim() || newRecipe.ingredients.length === 0} className={`w-full py-3 px-4 rounded-xl font-medium ${newRecipe.meal_name.trim() && newRecipe.ingredients.length > 0 ? 'bg-herb hover:bg-herb-deep text-white' : 'bg-sage/40 text-muted cursor-not-allowed'} transition-colors`}>
                  {t('recipes.saveRecipe')}
                </button>
              </div>
            </div>
          </div>}
      </main>
      {/* Add Folder Modal */}
      {showAddFolder && <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
        <div className="bg-surface rounded-xl shadow-lg max-w-sm w-full">
          <div className="p-4 border-b border-line flex justify-between items-center">
            <h3 className="font-medium text-ink">{t('recipes.createCategory')}</h3>
            <button onClick={() => setShowAddFolder(false)} className="p-1 rounded-full hover:bg-sage/50">
              <XIcon size={20} className="text-muted" />
            </button>
          </div>
          <div className="p-6">
            <div className="mb-4">
              <label htmlFor="folder-name" className="block text-ink mb-2">
                {t('recipes.categoryName')}
              </label>
              <input type="text" id="folder-name" value={newFolderName} onChange={e => setNewFolderName(e.target.value)} placeholder={t('recipes.categoryPlaceholder')} className="w-full p-3 border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-herb/30 focus:border-transparent" />
            </div>
            <div className="flex gap-2 pt-2">
              <button onClick={() => setShowAddFolder(false)} className="w-1/2 bg-sage/40 text-ink py-2 rounded-lg">
                {t('common.cancel')}
              </button>
              <button onClick={handleCreateFolder} disabled={!newFolderName.trim()} className={`w-1/2 ${newFolderName.trim() ? 'bg-herb text-white' : 'bg-sage/60 text-muted cursor-not-allowed'} py-2 rounded-lg`}>
                {t('common.create')}
              </button>
            </div>
          </div>
        </div>
      </div>}
      {/* Edit Folder Modal */}
      {editingFolder && <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
        <div className="bg-surface rounded-xl shadow-lg max-w-sm w-full">
          <div className="p-4 border-b border-line flex justify-between items-center">
            <h3 className="font-medium text-ink">{t('recipes.renameCategory')}</h3>
            <button onClick={() => setEditingFolder(null)} className="p-1 rounded-full hover:bg-sage/50">
              <XIcon size={20} className="text-muted" />
            </button>
          </div>
          <div className="p-6">
            <div className="mb-4">
              <label htmlFor="folder-name-edit" className="block text-ink mb-2">
                {t('recipes.categoryName')}
              </label>
              <input type="text" id="folder-name-edit" value={newFolderName} onChange={e => setNewFolderName(e.target.value)} placeholder={t('recipes.categoryPlaceholder')} className="w-full p-3 border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-herb/30 focus:border-transparent" />
            </div>
            <div className="flex gap-2 pt-2">
              <button onClick={() => setEditingFolder(null)} className="w-1/2 bg-sage/40 text-ink py-2 rounded-lg">
                {t('common.cancel')}
              </button>
              <button onClick={handleUpdateFolder} disabled={!newFolderName.trim()} className={`w-1/2 ${newFolderName.trim() ? 'bg-herb text-white' : 'bg-sage/60 text-muted cursor-not-allowed'} py-2 rounded-lg`}>
                {t('recipes.update')}
              </button>
            </div>
          </div>
        </div>
      </div>}
      {/* Delete Folder Confirmation Modal */}
      {showDeleteFolderConfirmation && <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
        <div className="bg-surface rounded-xl shadow-lg max-w-sm w-full">
          <div className="p-6">
            <div className="flex items-center text-herb mb-4">
              <AlertCircleIcon size={24} className="mr-2" />
              <h3 className="text-lg font-medium">{t('recipes.deleteCategory')}</h3>
            </div>
            <p className="text-muted mb-2">
              {t('recipes.deleteCategoryConfirm', { name: folderToDelete ? localizeFolderName(t, folderToDelete.name, folderToDelete.system_key) : '' })}
            </p>
            <p className="text-muted text-sm mb-6">
              {t('recipes.deleteCategoryNote')}
            </p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setShowDeleteFolderConfirmation(false)} className="px-4 py-2 bg-sage/40 hover:bg-sage/60 text-ink rounded-lg transition-colors">
                {t('common.cancel')}
              </button>
              <button onClick={handleDeleteFolder} className="px-4 py-2 bg-herb hover:bg-herb-deep text-white rounded-lg transition-colors">
                {t('common.delete')}
              </button>
            </div>
          </div>
        </div>
      </div>}
    </div></div>;
}