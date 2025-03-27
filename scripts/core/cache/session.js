/** @type {Object.<import("@hubsome/types").Environment, Map.<string,any>>} */
const cache = {
    frontend: new Map(),
    backend: new Map(),
    api: new Map()
};
import * as database from "../../database/index.js";
import { getSessionIdsByResource } from "../../session/registry.js";

import {
    getAdvisor,
    getApi,
    getFrontendPublic,
    getMember,
    getShared,
    getUser
} from "../../route/context.js";

/**
 * gets the currently cached session context for a requested session
 * @param {import("@hubsome/types").SessionId} sessionId
 * @param {import("@hubsome/types").Environment} target
 * @param {boolean} [clone]
 * @returns {object} the cached context object
 */
function get(sessionId, target, clone) {
    try {
        if (!cache[target].has(sessionId)) {
            return null;
        }
        return clone
            ? structuredClone(cache[target].get(sessionId))
            : cache[target].get(sessionId);
    } catch (error) {
        throw error;
    }
}

/**
 * overwrite the session cache of the requested session and environment
 * @param {import("@hubsome/types").SessionId} sessionId
 * @param {object} data
 * @param {import("@hubsome/types").Environment} target
 */
function set(sessionId, data, target) {
    try {
        cache[target].set(sessionId, data);
    } catch (error) {
        throw error;
    }
}

/**
 * check if a session cache has already cached an environment
 * @param {import("@hubsome/types").Environment} target
 * @param {import("@hubsome/types").Environment} key
 * @returns {boolean}
 */
function has(target, key) {
    try {
        return cache[target].has(key);
    } catch (error) {
        throw error;
    }
}

class RebuildOptionsInit {
    constructor(sessionCache) {
        this.locale =
            sessionCache.session.locale ??
            sessionCache.connection.request.locale ??
            null;
    }
}

/**
 *
 * @param {import("@hubsome/types").Environment} [targetToRebuild]
 * @param {import("@hubsome/types").SessionId} [sessionIdToRebuild]
 * @param {object} [options]
 * @param {string} [options.locale]
 * @param {boolean} [options.reissue_session]
 * @returns {Promise<void>}
 */
async function rebuild(targetToRebuild, sessionIdToRebuild, options) {
    try {
        for (const target in cache) {
            try {
                if (targetToRebuild && targetToRebuild !== target) {
                    continue;
                }
                if (cache[target].size === 0) {
                    continue;
                }
                for (const [sessionId, sessionCache] of cache[
                    target
                ].entries()) {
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
                        const context = {};
                        if (sessionCache.connection) {
                            context.connection = sessionCache.connection;
                            if (options.locale) {
                                context.connection.request.locale =
                                    options.locale;
                            }
                        }
                        if (sessionCache._view) {
                            context._view = sessionCache._view;
                            context._layout = sessionCache._layout;
                        }
                        if (sessionCache.session) {
                            if (options.locale) {
                                sessionCache.session.locale = options.locale;
                            }
                            context.session = sessionCache.session;
                        }
                        switch (
                            sessionCache.session.issuer?.[target].resource
                        ) {
                            case "setup":
                            case "user":
                                buildForUser(context);
                                break;
                            case "member":
                                await buildForMember(
                                    sessionCache.session.member.uuid,
                                    context,
                                    options
                                );
                                break;
                            case "advisor":
                                await buildForAdvisor(
                                    sessionCache.session.advisor.uuid,
                                    context,
                                    options
                                );
                                break;
                            case "guest":
                                await buildForGuest(context, options);
                                break;
                            case "api":
                                await buildForApi(context);
                                break;
                        }
                        set(sessionId, context, target);
                    } catch (error) {}
                }
            } catch (error) {}
        }
    } catch (error) {
        throw error;
    }
}

function buildForUser(context) {
    getUser(context);
    return context;
}

async function buildForGuest(context, options) {
    await getFrontendPublic(context, options);
    await getShared(context, "frontend", options);
    return context;
}

async function buildForMember(memberUuid, context, options) {
    await getFrontendPublic(context, options);
    await getShared(context, "frontend", options);
    await getMember(memberUuid, context);
    return context;
}

async function buildForAdvisor(advisorUuid, context, options) {
    await getFrontendPublic(context, options);
    await getShared(context, "frontend", options);
    await getAdvisor(advisorUuid, context);
    return context;
}

async function buildForApi(context) {
    await getShared(context, "api");
    await getApi(context);
    return context;
}

function clear() {
    try {
        clearOnRefresh();
        return;
        for (const target in cache) {
            cache[target].clear();
        }
        return true;
    } catch (error) {
        throw error;
    }
}

function clearOnRefresh() {
    try {
        for (const target in cache) {
            if (cache[target].size === 0) {
                continue;
            }
            for (const cacheDataset of cache[target].values()) {
                cacheDataset._clear = true;
            }
        }
        return true;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").Environment} target
 * @returns
 */
function clearByTarget(target) {
    try {
        if (!cache[target]) {
            throw `invalid cache target ${target}`;
        }
        cache[target].clear();
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").SessionId} sessionId
 * @param {import("@hubsome/types").Environment} [target]
 * @returns
 */
function clearBySession(sessionId, target) {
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

function updateResourceByUuid(resource, resourceData) {
    for (const target in cache) {
        if (cache[target].size === 0) {
            continue;
        }
        for (const [sessionId, sessionCache] of cache[target].entries()) {
            const index = sessionCache[resource].findIndex(function (item) {
                return item.uuid === resourceData.uuid;
            });
            if (index === -1) {
                continue;
            }
            sessionCache[resource][index] = resourceData;
        }
    }
}

async function updateCart(resourceUuid, resource, sessionId) {
    try {
        const cartAll = await database.cart.all.getByResource(
            resource,
            resourceUuid
        );
        if (cartAll) {
            for (const item of cartAll) {
                await database.cart.shared.extend(item);
            }
        }
        const cacheSession = get(sessionId, "frontend");
        cacheSession.cart = cartAll;
        set(sessionId, cacheSession, "frontend");
        return true;
    } catch (error) {
        throw error;
    }
}

async function updateSessionResourceCart(resourceUuid, resource) {
    try {
        const sessionId = getSessionIdsByResource(resourceUuid);
        const cartAll = await database.cart.all.getByResource(
            resource,
            resourceUuid
        );
        if (cartAll) {
            for (const item of cartAll) {
                await database.cart.shared.extend(item);
            }
        }
        for (const item of sessionId) {
            const cacheSession = get(
                resource === "api" ? resourceUuid : item,
                resource === "api" ? "api" : "frontend"
            );
            cacheSession.session[resource].cart = cartAll;
            cacheSession.session.issuer.frontend.cart = cartAll;
            set(item, cacheSession, "frontend");
        }
        return true;
    } catch (error) {
        throw error;
    }
}

function clearCart(sessionId) {
    try {
        const cacheSession = get(sessionId, "frontend");
        cacheSession.cart = null;
        set(sessionId, cacheSession, "frontend");
        return true;
    } catch (error) {
        throw error;
    }
}

function clearSessionResourceCart(resource, sessionId) {
    try {
        const cacheSession = get(sessionId, "frontend");
        cacheSession.session[resource].cart = null;
        set(sessionId, cacheSession, "frontend");
        return true;
    } catch (error) {
        throw error;
    }
}

export {
    cache,
    get,
    set,
    has,
    clear,
    clearOnRefresh,
    clearByTarget,
    clearBySession,
    clearCart,
    clearSessionResourceCart,
    updateCart,
    updateSessionResourceCart,
    updateResourceByUuid,
    rebuild,
    buildForAdvisor,
    buildForMember,
    buildForUser
};
