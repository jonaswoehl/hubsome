import type { BrowserEnvironment, SessionId } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { getBackendLocale, isBackendLocale } from "@src/scripts/locale/backend.js";
import { getSupportedOrDefault } from "@src/scripts/locale/request.js";

/**
 * the language a session reads in: in the backend the one of the interface (that of the request, else the one the user
 * chose), on the website the one of the request, else the one of the session - the default language for one that is
 * not supported, or without a session
 */
export function getSessionLocale(sessionId: SessionId | null, target: BrowserEnvironment): string {
    const cacheSession = sessionId ? core.cache.session.get(sessionId, target, false) : null;
    if (target === "backend") {
        const localeBackend = cacheSession?.connection?.request?.locale_backend;
        return isBackendLocale(localeBackend) ? localeBackend : getBackendLocale(cacheSession?.session?.user?.config);
    }
    return getSupportedOrDefault(cacheSession?.connection?.request?.locale, cacheSession?.session?.locale);
}
