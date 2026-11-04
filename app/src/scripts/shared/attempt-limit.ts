/**
 * how often something may happen within a window - e.g. signin mails for one address. in memory: a restart starts
 * every count anew, which is fine for what it guards against (mails sent to somebody over and over, codes tried)
 */
const attempt = new Map<string, number[]>();

/**
 * counts an attempt under a key and says whether it is still within the limit - false once `limit` attempts were
 * made within `windowMs`, without counting that one
 */
export function attemptValid(key: string, limit: number, windowMs: number): boolean {
    const now = Date.now();
    const recent = (attempt.get(key) ?? []).filter(time => now - time < windowMs);
    if (recent.length >= limit) {
        attempt.set(key, recent);
        return false;
    }
    recent.push(now);
    attempt.set(key, recent);
    return true;
}

/**
 * drops the keys whose attempts are all older than an hour, so the map does not grow forever
 */
export function sweepAttempts(): void {
    const now = Date.now();
    for (const [key, list] of attempt) {
        if (list.every(time => now - time > 60 * 60 * 1000)) {
            attempt.delete(key);
        }
    }
}
