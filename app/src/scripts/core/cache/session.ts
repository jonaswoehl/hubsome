import type {
    Cart,
    Environment,
    ResourceBase,
    ResourceIdentifier,
    ResourceUUID,
    SessionCache,
    SessionData,
    SessionDataRaw,
    SessionId
} from "@types";

import { EventEmitter } from "node:events";
import { AsyncLocalStorage } from "node:async_hooks";
class PublicEmitter extends EventEmitter {};
export const emitter = new PublicEmitter();

export const cache: Record<Environment, Map<SessionId, SessionCache>> = {
    frontend: new Map(),
    backend: new Map(),
    api: new Map()
};
import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import * as config from "@src/config.js";
import { getSessionIdsByResource } from "@src/scripts/session/registry.js";
import { isMemberTemplate } from "@src/scripts/session/member-template.js";
import { applyMemberAccessToContext } from "@src/scripts/member-access/context.js";

import {
    getApi,
    getFrontendPublic,
    getMember,
    getShared,
    getUser
} from "@src/scripts/route/context.js";

/**
 * gets the currently cached session context for a requested session
 */
export function get(
    sessionId: SessionId,
    target: Environment,
    clone?: boolean
): SessionCache | null {
    if (!cache[target].has(sessionId)) {
        return null;
    }
    return clone
        ? (structuredClone(cache[target].get(sessionId)) ?? null)
        : (cache[target].get(sessionId) ?? null);
}

/**
 * the contexts without a row in `session` (e.g. of a member token) - they fall out of the cache after `idleMs` without
 * a request instead of with their session, see `sweepIdle`
 */
const idle = new Map<SessionId, { target: Environment; idleMs: number; usedAt: number }>();

type SetOptions = {
    /** the context has no row in `session` and is dropped after this long without `touch` */
    idleMs?: number;
};

/**
 * overwrite the session cache of the requested session and environment
 */
export function set(sessionId: SessionId, data: any, target: Environment, options?: SetOptions) {
    cache[target].set(sessionId, data);
    if (options?.idleMs) {
        idle.set(sessionId, { target, idleMs: options.idleMs, usedAt: Date.now() });
    }
}

/** marks a context set with `idleMs` as used - its idle time starts anew */
export function touch(sessionId: SessionId): void {
    const entry = idle.get(sessionId);
    if (entry) {
        entry.usedAt = Date.now();
    }
}

/** whether a context expires by idle time rather than with a row in `session` */
export function isIdleExpiring(sessionId: SessionId): boolean {
    return idle.has(sessionId);
}

/** drops the contexts set with `idleMs` that were not used for that long - run by the scheduler */
export function sweepIdle(): void {
    const now = Date.now();
    for (const [sessionId, entry] of idle) {
        if (now - entry.usedAt > entry.idleMs) {
            idle.delete(sessionId);
            cache[entry.target].delete(sessionId);
        }
    }
}

/**
 * check if a session cache has already cached an environment
 */
export function has(target: Environment, key: SessionId): boolean {
    try {
        return cache[target].has(key);
    } catch (error) {
        throw error;
    }
}

class RebuildOptionsInit implements RebuildOptions {
    locale: string;
    reissue_session: boolean;
    constructor(sessionCache: SessionCache) {
        this.locale =
            sessionCache.session.locale ??
            sessionCache.connection.request.locale ??
            null;
        this.reissue_session = false;
    }
}

type RebuildOptions = {
    locale?: string;
    reissue_session?: boolean;
    /** the updated data object stored in the database */
    session_data_updated?: SessionDataRaw | null;
};

/**
 * a run whose rebuilds wait until it is done - every write rebuilds every session, a batch of writes rebuilds once
 * at its end instead, see `runWithDeferredRebuild`
 */
const rebuildDeferred = new AsyncLocalStorage<{ pending: boolean }>();

export async function runWithDeferredRebuild<T>(run: () => Promise<T>): Promise<T> {
    const store = { pending: false };
    try {
        return await rebuildDeferred.run(store, run);
    } finally {
        if (store.pending) {
            await rebuild();
        }
    }
}

export async function rebuild(
    targetToRebuild?: Environment,
    sessionIdToRebuild?: SessionId,
    options?: RebuildOptions
): Promise<void> {
    const deferred = rebuildDeferred.getStore();
    if (deferred) {
        // rebuilt as a whole at the end of the run - one rebuild of everything covers every one asked for
        deferred.pending = true;
        return;
    }
    const targets = Object.keys(cache) as Environment[];
    let sliceStart = performance.now();
    for (const target of targets) {
        try {
            if (targetToRebuild && targetToRebuild !== target) {
                continue;
            }
            if (cache[target].size === 0) {
                continue;
            }
            for (let [sessionId, sessionCache] of cache[target].entries()) {
                try {
                    if (
                        sessionIdToRebuild &&
                        sessionIdToRebuild !== sessionId
                    ) {
                        continue;
                    }
                    // the requests waiting are answered in between - the contexts are built in the thread that serves the pages
                    if (performance.now() - sliceStart > config.performance.session_rebuild_slice_ms) {
                        await new Promise(resolve => setImmediate(resolve));
                        sliceStart = performance.now();
                        // the session ended meanwhile, or got another context
                        const current = cache[target].get(sessionId);
                        if (!current) {
                            continue;
                        }
                        sessionCache = current;
                    }
                    // the options of the caller hold for every session - without them each session keeps its own
                    // (language), instead of all taking those of the first one
                    const sessionOptions: RebuildOptions = options ?? new RebuildOptionsInit(sessionCache);
                    const context: SessionCache = (() => {
                        const connection = sessionCache.connection;
                        const session = (sessionOptions.session_data_updated ??
                            sessionCache.session) as SessionData;
                        session.id = sessionId;
                        const setting = core.cache.core.get("setting");
                        if (sessionOptions.locale) {
                            connection.request.locale = sessionOptions.locale;
                            session.locale = sessionOptions.locale;
                        }
                        return {
                            connection,
                            config,
                            session,
                            setting,
                            site: {
                                name: setting.core.link.root.name,
                                url: {
                                    root: setting.core.link.root
                                }
                            }
                        };
                    })();
                    const sessionSource = context.session;
                    switch (sessionSource.issuer?.[target]?.resource) {
                        case "setup":
                        case "user":
                            buildForUser(context);
                            break;
                        case "guest":
                            await buildForGuest(context, sessionOptions);
                            break;
                        case "api":
                            await buildForApi(context);
                            break;
                        default: {
                            const resource = sessionSource.issuer?.[target]?.resource;
                            // the `member` table and every custom resource built on the member template
                            if (!resource || !isMemberTemplate(resource)) {
                                throw `invalid session issuer ${resource}`;
                            }
                            if (!sessionSource.member) {
                                throw "can not find member in session cache";
                            }
                            await buildForMember(
                                sessionSource.member.uuid,
                                context,
                                sessionOptions,
                                resource
                            );
                            break;
                        }
                    }
                    set(sessionId, context, target);
                } catch (error) {
                    console.trace(error)
                }
            }
        } catch (error) {
            console.trace(error)
        }
    }
    emitter.emit("rebuild", {
        target: targetToRebuild,
        session_id: sessionIdToRebuild,
        options
    })
}

export function buildForUser(context: SessionCache): SessionCache {
    getUser(context);
    return context;
}

async function buildForGuest(context: SessionCache, options: RebuildOptions) {
    await getFrontendPublic(context, options);
    await getShared(context, "frontend", options);
    applyMemberAccessToContext(context, null);
    return context;
}

export async function buildForMember(
    memberUuid: ResourceUUID,
    context: SessionCache,
    options: RebuildOptions,
    /** a custom resource built on the member template, defaults to the `member` table */
    resource: ResourceIdentifier = "member"
) {
    await getFrontendPublic(context, options);
    await getShared(context, "frontend", options);
    await getMember(memberUuid, context, resource);
    applyMemberAccessToContext(context, { resource, uuid: memberUuid });
    return context;
}

async function buildForApi(context: SessionCache) {
    await getShared(context, "api");
    await getApi(context);
    return context;
}

export function clear() {
    clearOnRefresh();
}

function isValidEnvironment(target: string): target is Environment {
    return target in cache;
}

function clearOnRefresh(): void {
    for (const target in cache) {
        if (!isValidEnvironment(target)) {
            throw `invalid environment ${target}`;
        }
        if (cache[target].size === 0) {
            continue;
        }
        for (const cacheDataset of cache[target].values()) {
            cacheDataset._clear = true;
        }
    }
}

export function clearBySession(sessionId: SessionId, target?: Environment) {
    try {
        if (!target || idle.get(sessionId)?.target === target) {
            idle.delete(sessionId);
        }
        if (!target) {
            cache.frontend.delete(sessionId);
            cache.backend.delete(sessionId);
            return;
        }
        cache[target].delete(sessionId);
    } catch (error) {
        throw error;
    }
}

/**
 * gives the contexts of the website and of the api keys their carts anew from the core cache, as `getShared`,
 * `getMember` and `getApi` read them and the cart of the issuer as `updateSessionResourceCart` sets it - after another
 * instance changed a cart (core/cluster/sync.ts), which does not tell whose it was
 */
export function refreshCart(): void {
    const cartAll = core.cache.core.get<Cart>("cart");
    const getCart = (resource: string, uuid: ResourceUUID) =>
        cartAll?.filter(item => item.resource === resource && item.resource_uuid === uuid) ?? null;
    for (const [sessionId, context] of cache.frontend) {
        const session = context.session;
        const issuer = session?.issuer?.frontend as { resource?: string; uuid?: ResourceUUID; cart?: unknown } | undefined;
        if (!issuer?.resource || !issuer.uuid || (issuer.resource !== "guest" && !isMemberTemplate(issuer.resource))) {
            continue;
        }
        const cart = getCart(issuer.resource, issuer.uuid);
        issuer.cart = cart;
        const slot = issuer.resource === "guest" ? "guest" : "member";
        const owner = session[slot];
        if (owner?.uuid === issuer.uuid) {
            session[slot] = { ...owner, cart } as never;
        }
        set(sessionId, context, "frontend");
    }
    for (const [sessionId, context] of cache.api) {
        const api = context.session?.api;
        if (api) {
            context.session.api = { ...api, cart: getCart("api", api.uuid) } as never;
            set(sessionId, context, "api");
        }
    }
}

export async function updateSessionResourceCart(
    resourceUuid: ResourceUUID,
    resource: ResourceIdentifier
) {
    if (resource === "api") {
        // an api key keeps no cart in a session - its context has no frontend issuer to hold one
        return;
    }
    let sessionId: SessionId[];
    try {
        sessionId = getSessionIdsByResource(resourceUuid);
    } catch (error) {
        // an owner without an open session (e.g. a member a webhook orders for) has no cart in a session
        return;
    }
    const cartAll = await database.cart.all.getByResource(
        resource,
        resourceUuid
    );
    const cartsExtended = cartAll
        ? await Promise.all(
              cartAll.map((item) => database.cart.shared.extend(item))
          )
        : null;
    for (const item of sessionId) {
        const cacheSession = get(item, "frontend");
        if (!cacheSession) {
            throw `no session cache for session ${item} found`;
        }
        if (
            !cacheSession.session.issuer?.frontend ||
            cacheSession.session.issuer.backend?.resource === "setup"
        ) {
            throw `no frontend session issuer found for session id ${item}`;
        }
        cacheSession.session.issuer.frontend.cart = cartsExtended;
        // where a theme reads it: session.guest.cart, or session.member.cart for every resource on the member template
        const slot = resource === "guest" ? "guest" : "member";
        const owner = cacheSession.session[slot];
        if (owner?.uuid === resourceUuid) {
            cacheSession.session[slot] = { ...owner, cart: cartsExtended } as never;
        }
        set(item, cacheSession, "frontend");
    }
}
