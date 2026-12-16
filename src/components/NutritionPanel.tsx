import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SparklesIcon } from 'lucide-react';
import type { Recipe } from '../api/types';
import { recipeApi } from '../api/recipes';
import { normalizeRecipe } from '../contexts/pantryContext';
import { classifyNutritionFailure, formatGrams, readNutrition, type NutritionFailure } from '../utils/nutrition';

interface NutritionPanelProps {
  recipe: Recipe;
  /** Called with the refreshed recipe after a successful estimate. */
  onUpdated: (recipe: Recipe) => void;
  /** Open the subscription screen (free users on 403 pro_required). */
  onUpgrade?: () => void;
}

/**
 * Per-serving nutrition ESTIMATE. Hidden entirely when the backend doesn't send the field
 * (`nutrition` undefined = older backend); `null` = supported but nothing stored yet.
 */
export function NutritionPanel({ recipe, onUpdated, onUpgrade }: NutritionPanelProps) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<NutritionFailure | null>(null);

  if (recipe.nutrition === undefined) return null;
  const n = readNutrition(recipe);
  const hasRecipeId = recipe.id && !recipe.id.startsWith('tmp-');

  const estimate = async () => {
    if (busy || !hasRecipeId) return;
    setBusy(true);
    setFailure(null);
    try {
      const res = await recipeApi.estimateNutrition(recipe.id, recipe.servings ?? undefined);
      if (res.success && res.data) {
        onUpdated(normalizeRecipe(res.data as unknown as Record<string, unknown>));
      } else {
        setFailure(classifyNutritionFailure(res));
      }
    } catch {
      setFailure('failed');
    } finally {
      setBusy(false);
    }
  };

  const rows: Array<[string, string]> = n
    ? [
        [t('recipes.nutrition.protein'), `${formatGrams(n.protein_g)} g`],
        [t('recipes.nutrition.carbs'), `${formatGrams(n.carbs_g)} g`],
        [t('recipes.nutrition.fat'), `${formatGrams(n.fat_g)} g`],
        ...(n.fiber_g != null ? [[t('recipes.nutrition.fiber'), `${formatGrams(n.fiber_g)} g`] as [string, string]] : []),
        ...(n.sugar_g != null ? [[t('recipes.nutrition.sugar'), `${formatGrams(n.sugar_g)} g`] as [string, string]] : []),
        ...(n.sodium_mg != null ? [[t('recipes.nutrition.sodium'), `${Math.round(n.sodium_mg)} mg`] as [string, string]] : []),
      ]
    : [];

  const failureText =
    failure === 'signup_required' ? t('recipes.nutrition.signupRequired')
    : failure === 'rate_limited' ? t('recipes.nutrition.rateLimited')
    : failure === 'failed' ? t('recipes.nutrition.failed')
    : null;

  return (
    <section className="border-b border-line pb-4" aria-label={t('recipes.nutrition.title')}>
      <div className="flex items-center justify-between mb-2">
        <h4 className="font-medium text-ink">
          {t('recipes.nutrition.title')}
          <span className="ml-2 align-middle text-[10px] uppercase tracking-wide font-semibold text-muted border border-line rounded px-1.5 py-0.5">
            {t('recipes.nutrition.est')}
          </span>
        </h4>
        {hasRecipeId && (
          <button
            type="button"
            onClick={estimate}
            disabled={busy}
            className="flex items-center text-sm text-herb hover:text-herb-deep disabled:opacity-60"
          >
            <SparklesIcon size={14} className="mr-1" />
            {busy ? t('recipes.nutrition.estimating') : n ? t('recipes.nutrition.refresh') : t('recipes.nutrition.estimate')}
          </button>
        )}
      </div>
      {n ? (
        <>
          <div className="flex items-baseline gap-1 mb-2">
            <span className="text-2xl font-bold text-ink">{Math.round(n.kcal)}</span>
            <span className="text-sm text-muted">{t('recipes.nutrition.kcal')}</span>
            {recipe.servings ? (
              <span className="text-xs text-muted ml-2">{t('recipes.nutrition.perServing', { count: recipe.servings })}</span>
            ) : null}
          </div>
          <dl className="grid grid-cols-3 gap-2 text-sm">
            {rows.map(([label, value]) => (
              <div key={label} className="bg-sage/40 rounded-lg px-2 py-1.5">
                <dt className="text-muted text-xs">{label}</dt>
                <dd className="text-ink font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <p className="text-sm text-muted">{t('recipes.nutrition.none')}</p>
      )}
      <p className="text-xs text-muted mt-2">{t('recipes.nutrition.disclaimer')}</p>
      {failure === 'pro_required' && (
        <div className="mt-2 rounded-lg border border-line bg-sage/40 p-3 text-sm text-ink" role="alert">
          <p>{t('recipes.nutrition.proRequired')}</p>
          {onUpgrade && (
            <button type="button" onClick={onUpgrade} className="mt-2 bg-herb text-white px-3 py-1.5 rounded-lg text-sm">
              {t('recipes.nutrition.upgrade')}
            </button>
          )}
        </div>
      )}
      {failureText && <p className="mt-2 text-sm text-red-600" role="alert">{failureText}</p>}
    </section>
  );
}
