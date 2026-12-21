import type { HTTPRequest, ResourceIdentifier, ResourceUUID, Resource, Setting, SettingCoreRouter } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { getMethod, isLocaleSupported } from "@src/scripts/locale/request.js";
import { getEventContext } from "@src/scripts/hook/event/context.js";
import { addAutomaticRedirect, matchRedirect, removeShadowedRedirect, toComparablePath, type RedirectMatch } from "./redirect.js";

/**
 * the redirects at work: the one a request of the website is answered with, and the automatic ones - hubsome keeps
 * the address of every item that has one, and when it changes (its slug, its collections, the page it is rendered
 * by) a redirect leads from the old address to the new one
 */

/** the resources of hubsome whose items have an address - and every custom resource */
const resourceRouted = ["page", "post", "article", "business", "member"];

type Address = { resource: ResourceIdentifier; uuid: ResourceUUID; url: string };

/** the last address of every item, by `<resource>:<uuid>` - an item that is gone keeps it, its uuid never returns */
const known = new Map<string, Address>();
let watching = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let running: Promise<void> = Promise.resolve();

function isLocale(segment: string): boolean {
    return getMethod() === "parameter" && isLocaleSupported(segment);
}

/** an address without the language in front, as the automatic redirects keep it */
function withoutLocale(url: string): string {
    const [, first, ...rest] = url.split("/");
    if (first && isLocale(first)) {
        return `/${rest.join("/")}`.replace(/\/+$/, "") || "/";
    }
    return url.replace(/\/+$/, "") || "/";
}

/** the address of every item that has one, without the language */
function collect(): Map<string, Address> {
    const result = new Map<string, Address>();
    const codes = [
        ...resourceRouted,
        ...(core.cache.core.get<Resource>("resource") ?? []).map(item => item.code)
    ];
    for (const resource of codes) {
        const items = core.cache.core.get<{ uuid?: ResourceUUID; url?: unknown }>(resource);
        if (!Array.isArray(items)) {
            continue;
        }
        for (const item of items) {
            if (!item?.uuid || typeof item.url !== "string" || !item.url) {
                continue;
            }
            result.set(`${resource}:${item.uuid}`, { resource, uuid: item.uuid, url: withoutLocale(item.url) });
        }
    }
    return result;
}

/**
 * notes the addresses of the items and starts to follow their changes - called once hubsome booted, again after a
 * reboot (which notes them anew, without redirects)
 */
export function startRedirectWatch(): void {
    known.clear();
    for (const [key, address] of collect()) {
        known.set(key, address);
    }
    if (watching) {
        return;
    }
    watching = true;
    core.cache.core.onChange(function (resource) {
        // the settings hold the redirects themselves
        if (resource === "setting") {
            return;
        }
        if (timer) {
            clearTimeout(timer);
        }
        // a change comes in several steps (the item, then the addresses of the items rendered by it) - checked once
        // they are done
        timer = setTimeout(function () {
            timer = null;
            running = running.then(checkAddress).catch(function (error) {
                console.error("[scripts/route/redirect-watch] can not create the redirects of changed addresses", error);
            });
        }, 250);
    });
}

/**
 * compares the addresses of the items with the ones noted: a redirect from every old address to its new one, and none
 * left that starts where an item lives now
 */
export async function checkAddress(): Promise<void> {
    const setting = core.cache.core.get<Setting>("setting");
    if (!setting?.core?.router) {
        return;
    }
    const current = collect();
    const changes: { from: string; to: string; resource: ResourceIdentifier; resource_uuid: ResourceUUID }[] = [];
    for (const [key, address] of current) {
        const previous = known.get(key);
        if (previous && previous.url !== address.url) {
            changes.push({ from: previous.url, to: address.url, resource: address.resource, resource_uuid: address.uuid });
        }
        known.set(key, address);
    }
    let router: SettingCoreRouter = setting.core.router;
    let changed = false;
    if (router.automatic?.active) {
        for (const change of changes) {
            const next = addAutomaticRedirect(router, change);
            if (next) {
                router = next;
                changed = true;
            }
        }
    }
    const live = new Set([...current.values()].map(address => toComparablePath(address.url)));
    const pruned = removeShadowedRedirect(router, live);
    if (pruned) {
        router = pruned;
        changed = true;
    }
    if (!changed) {
        return;
    }
    // who changed the address, as the change was made in their listener or request - hubsome itself otherwise
    await hook["setting/core/update-router"](router, getEventContext()?.created_by ?? "core");
}

/**
 * the redirect a request of the website is answered with, or null
 */
export function getRequestRedirect(req: Pick<HTTPRequest, "method" | "path" | "originalUrl">): RedirectMatch | null {
    const router = core.cache.core.get<Setting>("setting")?.core.router;
    if (!router?.active || !router.routes?.length) {
        return null;
    }
    const query = req.originalUrl.includes("?") ? req.originalUrl.slice(req.originalUrl.indexOf("?") + 1) : null;
    return matchRedirect(router, { method: req.method, path: req.path, query }, isLocale);
}
