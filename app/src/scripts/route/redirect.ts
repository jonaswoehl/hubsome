import type {
    ResourceIdentifier,
    ResourceUUID,
    RouterRedirectStatus,
    RouterRoute,
    SettingCoreRouter
} from "@src/types/index.js";

import { StatusError } from "@src/scripts/shared/status.js";

/**
 * the redirects of the website (setting `core.router`): set in the backend - to a path of the instance or to another
 * website - and created by hubsome when the address of an item changes (`automatic`). they are followed for the
 * requests of the website only, never for the backend, the api or the mcp server
 */

/** 301 and 308 permanent, 302 and 307 temporary - 307 and 308 keep the method of the request (e.g. a form sent) */
export const redirectStatus: readonly RouterRedirectStatus[] = [301, 302, 307, 308];

/** the paths a redirect never starts at - they are answered before the website, a redirect there would never apply */
const sourceReserved = ["api", "mcp"];

/** a request a redirect of this status is followed for - 301 and 302 change a form sent to a GET, so only reads */
function isMethodRedirected(status: RouterRedirectStatus, method: string): boolean {
    // a status stored as text before it was a number
    const code = Number(status);
    return code === 307 || code === 308 || method === "GET" || method === "HEAD";
}

export function isRedirectStatus(value: unknown): value is RouterRedirectStatus {
    return redirectStatus.includes(Number(value) as RouterRedirectStatus);
}

/** whether the target of a redirect is an address of another website */
export function isRedirectExternal(target: string): boolean {
    return /^https?:\/\//i.test(target);
}

/** a path as it is compared: decoded, without a trailing slash, in lower case */
export function toComparablePath(value: string): string {
    let path = value.split(/[?#]/)[0] ?? "";
    try {
        path = decodeURI(path);
    } catch {
        // a malformed escape is compared as it is
    }
    path = path.replace(/\/+$/, "");
    return (path || "/").toLowerCase();
}

/**
 * the path a redirect starts at: a path of the instance, without query and hash, without a trailing slash. throws a
 * 422 otherwise
 */
export function normalizeRedirectSource(value: unknown, backendNamespace?: string | null): string {
    if (typeof value !== "string" || !value.trim()) {
        throw new StatusError(422, "redirect_source_missing", "a redirect needs the path it starts at");
    }
    const raw = value.trim();
    if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) {
        throw new StatusError(422, "redirect_source_invalid", `the start of a redirect is a path of the website, e.g. /old-page - not ${raw}`);
    }
    if (/[?#]/.test(raw)) {
        throw new StatusError(422, "redirect_source_invalid", `the start of a redirect is a path without query and anchor - not ${raw}`);
    }
    const path = new URL(raw, "http://hubsome.invalid").pathname.replace(/\/+$/, "") || "/";
    const segment = path.split("/")[1]?.toLowerCase() ?? "";
    const reserved = [...sourceReserved, ...(backendNamespace ? [backendNamespace.toLowerCase()] : [])];
    if (reserved.includes(segment)) {
        throw new StatusError(422, "redirect_source_reserved", `a redirect can not start below /${segment} - it is no page of the website`);
    }
    return path;
}

/**
 * where a redirect leads: a path of the instance, with query and anchor, or an address of another website (`http://`,
 * `https://`). throws a 422 otherwise - e.g. for `javascript:` or `//other.example`
 */
export function normalizeRedirectTarget(value: unknown): string {
    if (typeof value !== "string" || !value.trim()) {
        throw new StatusError(422, "redirect_target_missing", "a redirect needs the address it leads to");
    }
    const raw = value.trim();
    if (isRedirectExternal(raw)) {
        let url: URL;
        try {
            url = new URL(raw);
        } catch {
            throw new StatusError(422, "redirect_target_invalid", `${raw} is no valid address`);
        }
        if (!url.hostname) {
            throw new StatusError(422, "redirect_target_invalid", `${raw} is no valid address`);
        }
        return url.href;
    }
    if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) {
        throw new StatusError(422, "redirect_target_invalid", `a redirect leads to a path of the website (e.g. /new-page) or to an address with http:// or https:// - not ${raw}`);
    }
    const url = new URL(raw, "http://hubsome.invalid");
    return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * the redirects as they are stored: every one checked, the status a number - throws a 422 for a redirect that is not
 * valid, two that start at the same path, one that leads to where it starts and redirects that lead in a circle
 */
export function normalizeRouter(data: unknown, backendNamespace?: string | null): SettingCoreRouter {
    if (typeof data !== "object" || data === null) {
        throw new StatusError(422, "invalid_body", "the redirects are an object with active, automatic and routes");
    }
    const input = data as Partial<Record<keyof SettingCoreRouter, unknown>>;
    const automatic = (input.automatic ?? {}) as Partial<SettingCoreRouter["automatic"]>;
    const automaticStatus = Number(automatic.http_status ?? 301);
    if (!isRedirectStatus(automaticStatus)) {
        throw new StatusError(422, "redirect_status_invalid", `the status of a redirect is one of ${redirectStatus.join(", ")}`);
    }
    if (input.routes !== null && input.routes !== undefined && !Array.isArray(input.routes)) {
        throw new StatusError(422, "invalid_body", "the redirects are a list (routes)");
    }
    const routes: RouterRoute[] = [];
    const sourceSeen = new Set<string>();
    for (const item of (input.routes ?? []) as Partial<RouterRoute>[]) {
        const route = normalizeRoute(item, backendNamespace);
        const source = toComparablePath(route.url_source);
        if (sourceSeen.has(source)) {
            throw new StatusError(422, "redirect_duplicate", `two redirects start at ${route.url_source}`);
        }
        sourceSeen.add(source);
        routes.push(route);
    }
    assertNoLoop(routes);
    return {
        active: input.active !== false,
        automatic: {
            active: automatic.active !== false,
            http_status: automaticStatus
        },
        routes: routes.length > 0 ? routes : null
    };
}

function normalizeRoute(item: Partial<RouterRoute>, backendNamespace?: string | null): RouterRoute {
    if (typeof item !== "object" || item === null) {
        throw new StatusError(422, "invalid_body", "a redirect is an object with url_source, url_target and http_status");
    }
    const source = normalizeRedirectSource(item.url_source, backendNamespace);
    const target = normalizeRedirectTarget(item.url_target);
    const status = Number(item.http_status ?? 301);
    if (!isRedirectStatus(status)) {
        throw new StatusError(422, "redirect_status_invalid", `the status of a redirect is one of ${redirectStatus.join(", ")} - not ${item.http_status}`);
    }
    if (!isRedirectExternal(target) && toComparablePath(target) === toComparablePath(source)) {
        throw new StatusError(422, "redirect_loop", `the redirect from ${source} leads to itself`);
    }
    const route: RouterRoute = {
        url_source: source,
        url_target: target,
        http_status: status,
        active: item.active !== false
    };
    if (item.automatic === true) {
        route.automatic = true;
        route.resource = item.resource ?? null;
        route.resource_uuid = item.resource_uuid ?? null;
    }
    route.created_at = typeof item.created_at === "string" ? item.created_at : new Date().toISOString();
    return route;
}

/** throws unless following the active redirects within the instance ends somewhere */
function assertNoLoop(routes: RouterRoute[]): void {
    const next = new Map<string, string>();
    for (const route of routes) {
        if (route.active && !isRedirectExternal(route.url_target)) {
            next.set(toComparablePath(route.url_source), toComparablePath(route.url_target));
        }
    }
    for (const start of next.keys()) {
        const seen = new Set([start]);
        let current = next.get(start);
        while (current !== undefined) {
            if (seen.has(current)) {
                throw new StatusError(422, "redirect_loop", `the redirects starting at ${start} lead in a circle`);
            }
            seen.add(current);
            current = next.get(current);
        }
    }
}

// ----------
// following a redirect
// ----------

export type RedirectMatch = { location: string; status: RouterRedirectStatus };

/**
 * the redirect for a request of the website, or null: the active redirect that starts at its path - else, for a path
 * that begins with a language (`/de/old-page`), the one that starts at the rest of it (`/old-page`, as the automatic
 * ones are kept), whose target within the instance then keeps the language. the query of the request is handed on
 * to a target without one
 */
export function matchRedirect(
    router: SettingCoreRouter | null | undefined,
    request: { method: string; path: string; query?: string | null },
    isLocale: (segment: string) => boolean
): RedirectMatch | null {
    if (!router?.active || !router.routes?.length) {
        return null;
    }
    const routes = router.routes.filter(route => route.active && isMethodRedirected(route.http_status, request.method));
    const path = toComparablePath(request.path);
    const find = (value: string) => routes.find(route => toComparablePath(route.url_source) === value);
    let route = find(path);
    let locale: string | null = null;
    if (!route) {
        const [, first, ...rest] = path.split("/");
        if (first && isLocale(first)) {
            route = find(`/${rest.join("/")}`.replace(/\/+$/, "") || "/");
            locale = route ? first : null;
        }
    }
    if (!route) {
        return null;
    }
    let location = route.url_target;
    if (locale && !isRedirectExternal(location)) {
        const firstTarget = location.split(/[/?#]/)[1] ?? "";
        if (!isLocale(firstTarget.toLowerCase())) {
            location = `/${locale}${location === "/" ? "" : location}`;
        }
    }
    if (request.query && !location.includes("?")) {
        const [base, hash] = location.split("#");
        location = `${base}?${request.query}${hash !== undefined ? `#${hash}` : ""}`;
    }
    return { location, status: Number(route.http_status) as RouterRedirectStatus };
}

// ----------
// automatic redirects
// ----------

/**
 * the redirects once the address of an item changed from `from` to `to` (both without the language): one from the
 * old address to the new, the automatic ones that led to the old address lead to the new one, and an automatic one
 * that started at the new address is gone, as an item lives there now. a redirect set in the backend at the old
 * address stays as it is. null if nothing changes
 */
export function addAutomaticRedirect(
    router: SettingCoreRouter,
    change: { from: string; to: string; resource: ResourceIdentifier; resource_uuid: ResourceUUID },
    now: Date = new Date()
): SettingCoreRouter | null {
    const from = toComparablePath(change.from);
    const to = toComparablePath(change.to);
    if (from === to) {
        return null;
    }
    const routes: RouterRoute[] = [];
    let fromTaken = false;
    for (const route of router.routes ?? []) {
        const source = toComparablePath(route.url_source);
        if (route.automatic && source === to) {
            continue;
        }
        if (source === from) {
            if (!route.automatic) {
                fromTaken = true;
                routes.push(route);
                continue;
            }
            // replaced below
            continue;
        }
        if (route.automatic && !isRedirectExternal(route.url_target) && toComparablePath(route.url_target) === from) {
            routes.push({ ...route, url_target: change.to });
            continue;
        }
        routes.push(route);
    }
    if (!fromTaken) {
        routes.push({
            url_source: change.from,
            url_target: change.to,
            http_status: router.automatic.http_status,
            active: true,
            automatic: true,
            resource: change.resource,
            resource_uuid: change.resource_uuid,
            created_at: now.toISOString()
        });
    }
    return { ...router, routes };
}

/**
 * the redirects without the automatic ones that start where an item lives now - null if there is none
 */
export function removeShadowedRedirect(router: SettingCoreRouter, live: Set<string>): SettingCoreRouter | null {
    const routes = router.routes ?? [];
    const kept = routes.filter(route => !route.automatic || !live.has(toComparablePath(route.url_source)));
    return kept.length === routes.length ? null : { ...router, routes: kept.length > 0 ? kept : null };
}
