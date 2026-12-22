import type { SearchEntry, SearchSourceContext, SearchSourceDefinition, SessionId, Setting } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import { getIssuer } from "@src/scripts/session/registry.js";
import { getBackendPageKey, isBackendComponentAllowed, isBackendPageAllowed } from "@src/scripts/session/backend-access.js";
import { getBackendLocale, isBackendLocale, translate as translateBackend } from "@src/scripts/locale/backend.js";
import { translateFrontend } from "@src/scripts/helper/localize.js";
import { getBackendPageEntry } from "./backend-page.js";
import { getSearchSourceRegistered, groupSearchEntry, isSearchEntryMatch, normalizeSearchEntry } from "./entry.js";

/** the sources of hubsome itself, besides the ones of the extensions */
const coreSource: SearchSourceDefinition[] = [
    { code: "backend-page", target: "backend", entry: getBackendPageEntry }
];

/**
 * 
 */
function getContext(target: SearchSourceContext["target"], sessionId: SessionId | null): SearchSourceContext {
    const cacheSession = sessionId ? core.cache.session.get(sessionId, target, false) : null;
    const issuer = sessionId ? getIssuer(sessionId, target) : null;
    let localeCurrent: string;
    if (target === "backend") {
        const localeBackend = cacheSession?.connection?.request?.locale_backend;
        localeCurrent = isBackendLocale(localeBackend) ? localeBackend : getBackendLocale(cacheSession?.session?.user?.config);
    } else {
        const localeWebsite = cacheSession?.connection?.request?.locale ?? cacheSession?.session?.locale;
        localeCurrent = localeWebsite && locale.request.isLocaleSupported(localeWebsite)
            ? localeWebsite
            : locale.request.getDefault();
    }
    return {
        target,
        session_id: sessionId,
        issuer: issuer ? { resource: String(issuer.resource), uuid: issuer.uuid } : null,
        locale: localeCurrent,
        translate: (term, value, translation) => target === "backend"
            ? translateBackend(term, localeCurrent, value, translation)
            : translateFrontend(term, localeCurrent, value, translation)
    };
}

/**
 * the page of the backend an address leads to (its first segment below the namespace, below the settings the second
 * one as well) - null for an address outside of the backend
 */
function getBackendSegment(url: string): string | null {
    const namespace = core.cache.core.get<Setting>("setting")?.core?.link?.backend?.namespace;
    if (!namespace) {
        return null;
    }
    const path = url.split(/[?#]/)[0] ?? "";
    const prefix = `/${namespace}`;
    if (path !== prefix && !path.startsWith(`${prefix}/`)) {
        return null;
    }
    return getBackendPageKey(path.slice(prefix.length));
}

/** 
 * whether the user of a backend session may open what the entry leads to 
 */
function isBackendEntryAllowed(entry: SearchEntry, context: SearchSourceContext): boolean {
    const userUuid = context.issuer?.uuid;
    if (entry.component && entry.component.length > 0 && !isBackendComponentAllowed(userUuid, entry.component)) {
        return false;
    }
    const segment = getBackendSegment(entry.url);
    return segment === null || isBackendPageAllowed(userUuid, segment);
}

/**
 * the entries of a search by their group: those of the sources of hubsome and of `search/register` for the target,
 * and the ones handed to the search (`extra`, matched like a list of a source). a source that fails is left out - it
 * does not break the search
 *
 * in the backend with a session, the entries of the pages its user may not open are left out
 */
export async function getSearchEntry(
    target: SearchSourceContext["target"],
    query: string,
    sessionId: SessionId | null,
    extra?: SearchEntry[] | null
): Promise<Record<string, SearchEntry[]>> {
    const context = getContext(target, sessionId);
    const entry: SearchEntry[] = [];
    const source: SearchSourceDefinition[] = [
        ...coreSource.filter(item => item.target === target),
        ...getSearchSourceRegistered(target)
    ];
    if (Array.isArray(extra) && extra.length > 0) {
        source.push({ code: "option", target, entry: extra });
    }
    for (const item of source) {
        try {
            if (typeof item.entry === "function") {
                const list = await item.entry(query, context);
                for (const value of Array.isArray(list) ? list : []) {
                    const normalized = normalizeSearchEntry(value);
                    if (normalized) {
                        entry.push(normalized);
                    }
                }
                continue;
            }
            for (const value of item.entry) {
                const normalized = normalizeSearchEntry(value);
                if (normalized && isSearchEntryMatch(normalized, query)) {
                    entry.push(normalized);
                }
            }
        } catch (error) {
            console.error(`[scripts/search/source] the search source ${item.code} failed`, error);
        }
    }
    const allowed = target === "backend" && context.issuer
        ? entry.filter(item => isBackendEntryAllowed(item, context))
        : entry;
    return groupSearchEntry(allowed);
}
