/** Helpers that keep the chat input from ever dead-locking behind an approval card. */

export const RESUME_TIMEOUT_MS = 60_000;

export type ApprovalResultLike = {
    success?: boolean;
    code?: string;
    message?: string;
    statusCode?: number;
};

/** Runs fn and ALWAYS calls unlock afterwards (success, throw, or rejection). */
export async function withUnlock<T>(unlock: () => void, fn: () => Promise<T>): Promise<T> {
    try {
        return await fn();
    } finally {
        unlock();
    }
}

/** Rejects if the promise has not settled within ms, so a hung request cannot lock the UI. */
export function withTimeout<T>(promise: Promise<T>, ms: number = RESUME_TIMEOUT_MS): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export function isSignupRequired(res: ApprovalResultLike | null | undefined): boolean {
    return res?.code === 'signup_required';
}

/** Stream errors arrive as plain text (often the raw JSON body). */
export function isSignupRequiredMessage(message: string | null | undefined): boolean {
    return /signup_required/i.test(message ?? '');
}

/** A guest must never see approve/reject buttons: any interrupt becomes a sign-up CTA. */
export function guestInterruptToCta(response: { type?: string }): boolean {
    return response.type === 'interrupt';
}
