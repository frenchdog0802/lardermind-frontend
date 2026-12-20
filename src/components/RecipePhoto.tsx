import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CameraIcon, Loader2Icon, RefreshCwIcon, UtensilsCrossedIcon } from 'lucide-react';
import { recipeApi } from '../api/recipes';
import type { Recipe } from '../api/types';
import { normalizeRecipe } from '../contexts/pantryContext';
import { canGeneratePhoto, classifyPhotoFailure, photoFailureKey } from '../utils/recipePhoto';

interface RecipePhotoProps {
  recipe: Recipe;
  /** Layout/size classes for the frame, e.g. "aspect-[16/10] w-full rounded-t-xl". */
  className?: string;
  /** Called with the refreshed recipe after a successful generation. */
  onUpdated?: (recipe: Recipe) => void;
  /** 'card' = compact "Generate photo" pill when missing; 'detail' = full button + regenerate when present. */
  variant?: 'card' | 'detail';
  /** Hide all actions (display only). */
  readOnly?: boolean;
}

export function RecipePhoto({ recipe, className = '', onUpdated, variant = 'card', readOnly = false }: RecipePhotoProps) {
  const { t } = useTranslation();
  const url = recipe.image?.url || null;
  const [broken, setBroken] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setBroken(false), [url]);

  const showImg = Boolean(url) && !broken;
  const canAct = !readOnly && canGeneratePhoto(recipe);

  const run = async (e: React.MouseEvent, force: boolean) => {
    e.stopPropagation();
    if (busy || !canAct) return;
    setBusy(true);
    setError(null);
    try {
      const res = await recipeApi.generatePhoto(recipe.id, force ? { force: true } : undefined);
      if (res.success && res.data?.recipe) {
        onUpdated?.(normalizeRecipe(res.data.recipe as unknown as Record<string, unknown>));
      } else {
        setError(t(photoFailureKey(classifyPhotoFailure(res))));
      }
    } catch {
      setError(t(photoFailureKey('failed')));
    } finally {
      setBusy(false);
    }
  };

  const label = busy ? t('recipes.photo.generating') : showImg ? t('recipes.photo.regenerate') : t('recipes.photo.generate');

  return (
    <div className={`relative overflow-hidden bg-gradient-to-br from-amber-100 via-orange-50 to-rose-100 ${className}`}>
      {showImg ? (
        <img
          src={url!}
          alt={recipe.meal_name}
          loading="lazy"
          decoding="async"
          onError={() => setBroken(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-orange-300">
          <UtensilsCrossedIcon size={variant === 'detail' ? 44 : 32} aria-hidden="true" />
        </div>
      )}
      {canAct && (!showImg || variant === 'detail') && (
        <button
          type="button"
          onClick={e => run(e, showImg)}
          disabled={busy}
          aria-label={label}
          title={label}
          className={
            showImg
              ? 'absolute bottom-2 right-2 rounded-full bg-black/50 p-2 text-white backdrop-blur-sm hover:bg-black/70 disabled:opacity-70 transition-colors'
              : 'absolute bottom-2 right-2 inline-flex items-center gap-1.5 rounded-full bg-surface/90 px-3 py-1.5 text-xs font-medium text-herb-deep shadow-sm hover:bg-surface disabled:opacity-70 transition-colors'
          }
        >
          {busy ? (
            <Loader2Icon size={14} className="animate-spin" />
          ) : showImg ? (
            <RefreshCwIcon size={14} />
          ) : (
            <CameraIcon size={14} />
          )}
          {!showImg && <span>{label}</span>}
        </button>
      )}
      {error && (
        <div role="alert" className="absolute inset-x-2 top-2 rounded-lg bg-surface/95 px-3 py-1.5 text-xs text-ink shadow-sm">
          {error}
        </div>
      )}
    </div>
  );
}
