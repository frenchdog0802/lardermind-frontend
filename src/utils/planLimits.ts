/** Backend enforces AI chat quota per week (FREE 50 / PRO 300); older API shapes exposed a per-day number. */
export interface AiLimitSource {
  aiMessagesPerWeek?: number | null;
  aiMessagesPerDay?: number | null;
}

export type AiLimitPeriod = 'week' | 'day';

export interface AiLimit {
  count: number;
  period: AiLimitPeriod;
}

export const FALLBACK_AI_PER_WEEK = { free: 50, pro: 300 } as const;

const valid = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;

/**
 * Resolve the AI message limit for display. Prefers the weekly figure (what the backend enforces),
 * then a legacy daily figure, then the fallback constant. Never returns undefined/NaN.
 */
export function resolveAiLimit(
  tier: AiLimitSource | null | undefined,
  fallbackWeekly: number,
): AiLimit {
  if (valid(tier?.aiMessagesPerWeek)) return { count: tier.aiMessagesPerWeek, period: 'week' };
  if (valid(tier?.aiMessagesPerDay)) return { count: tier.aiMessagesPerDay, period: 'day' };
  return { count: fallbackWeekly, period: 'week' };
}
