import { formatLocalDate } from './calendarDates.ts';

/** Today's local date (YYYY-MM-DD) for the {{date}} slot in the 7-day plan prompts. */
export function planPromptDate(now: Date = new Date()): string {
  return formatLocalDate(now);
}
