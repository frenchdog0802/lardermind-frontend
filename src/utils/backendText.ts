/**
 * The backend may still send English placeholder strings (session titles, SSE status
 * messages, approval notes). Map the known ones to i18n keys at display time so the UI
 * follows the user's language; anything unknown is shown unchanged.
 */
type T = (key: string) => string;

const norm = (s: string) => s.trim().replace(/[….]+$/u, '').replace(/\s+/g, ' ').toLowerCase();

const KEYS: Record<string, string> = {
  'new chat': 'nav.newChat',
  'approved kitchen updates': 'ai.sessionTitleApproved',
  'rejected kitchen updates': 'ai.sessionTitleRejected',
  'thinking about your meal': 'ai.statusThinking',
  'that approval was handled': 'ai.approvalResolved',
};

export function localizeBackendText(t: T, text: string | undefined | null): string {
  if (!text) return text ?? '';
  const key = KEYS[norm(text)];
  return key ? t(key) : text;
}
