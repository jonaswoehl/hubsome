import type {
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
 * overwrite the session cache of the requested session and environment
 */
export function set(sessionId: SessionId, data: any, target: Environment) {
    try {
        cache[target].set(sessionId, data);
    } catch (error) {
        throw error;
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

export async function rebuild(
    targetToRebuild?: Environment,
    sessionIdToRebuild?: SessionId,
    options?: RebuildOptions
): Promise<void> {
    const targets = Object.keys(cache) as Environment[];
    for (const target of targets) {
        try {
            if (targetToRebuild && targetToRebuild !== target) {
                continue;
            }
            if (cache[target].size === 0) {
                continue;
            }
            for (const [sessionId, sessionCache] of cache[target].entries()) {
                try {
                    if (
                        sessionIdToRebuild &&
                        sessionIdToRebuild !== sessionId
                    ) {
                        continue;
                    }
                    if (!options) {
                        options = new RebuildOptionsInit(sessionCache);
                    }
                    const context: SessionCache = (() => {
                        const connection = sessionCache.connection;
                        const session = (options.session_data_updated ??
                            sessionCache.session) as SessionData;
                        session.id = sessionId;
                        const setting = core.cache.core.get("setting");
                        if (options?.locale) {
                            connection.request.locale = options.locale;
                            session.locale = options.locale;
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
                            },
                            _view: sessionCache._view,
                            _layout: sessionCache._layout
                        };
                    })();
                    const sessionSource = context.session;
                    switch (sessionSource.issuer?.[target]?.resource) {
                        case "setup":
                        case "user":
                            buildForUser(context);
                            break;
                        case "guest":
                            await buildForGuest(context, options);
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
                                options,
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

export async function updateSessionResourceCart(
    resourceUuid: ResourceUUID,
    resource: ResourceIdentifier
) {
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
        const cacheSession = get(
            resource === "api" ? resourceUuid : item,
            resource === "api" ? "api" : "frontend"
        );
        if (!cacheSession) {
            throw `no session cache for session ${item} found`;
        }
        if (
            !cacheSession.session.issuer?.frontend ||
            cacheSession.session.issuer.backend?.resource === "setup"
        ) {
            throw `no frontend session issuer found for session id ${item}`;
        }
        // cacheSession.session[resource].cart = cartsExtended;
        cacheSession.session.issuer.frontend.cart = cartsExtended;
        set(item, cacheSession, "frontend");
    }
}
