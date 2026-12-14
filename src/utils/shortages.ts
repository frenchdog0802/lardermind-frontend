/**
 * Display helpers for shortages. The backend computes identity, vague handling,
 * "on the shopping list" and quantity text; nothing here re-derives any of it.
 */
import type { BannerItem, MealConfirmShortage, WeekBanner } from '../api/types';

export type BannerLine = { key: string; text: string; listed: string | null };
export type BannerSection = { count: number; lines: BannerLine[] };
export type BannerViewModel = { need: BannerSection; onList: BannerSection; toTaste: BannerSection };

const line = (i: BannerItem): BannerLine => ({
  key: i.key,
  text: `${i.displayName} ${i.quantityLabel}`.trim(),
  listed: i.listedLabel ?? null,
});

/** Pure view-model of the server banner: same order, counts straight from the server. */
export function bannerViewModel(banner: WeekBanner): BannerViewModel {
  return {
    need: { count: banner.needCount, lines: banner.need.map(line) },
    onList: { count: banner.onListCount, lines: banner.onList.map(line) },
    toTaste: { count: banner.toTasteCount, lines: banner.toTaste.map(line) },
  };
}

/** One day-line entry, using server labels. */
export function shortageText(s: MealConfirmShortage): string {
  return `${s.displayName ?? s.name} ${s.quantityLabel ?? ''}`.trim();
}

/** Day lines: still missing = numeric shortages not already on the shopping list. */
export function missingForDay(shortages: MealConfirmShortage[] | undefined): MealConfirmShortage[] {
  return (shortages ?? []).filter((s) => !s.onShoppingList);
}
