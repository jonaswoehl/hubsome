import type { Setting } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

/**
 * private mode: the website behind a password (`setting.core.access.private`). it changes no other setting - what it
 * holds back (e.g. the sitemap, the rules of robots.txt) is asked for here with each request, so everything is as it
 * was set once it is switched off
 */
export function isPrivateActive(): boolean {
    return core.cache.core.get<Setting>("setting")?.core.access?.private?.active === true;
}

/**
 * whether private mode holds the website back from a session - it is on, and the session did not enter the password
 */
export function isPrivateLocked(session: { signin?: { private?: boolean | undefined } | undefined } | null | undefined): boolean {
    return isPrivateActive() && !session?.signin?.private;
}
